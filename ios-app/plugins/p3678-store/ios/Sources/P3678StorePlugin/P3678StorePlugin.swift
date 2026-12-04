import Foundation
import Capacitor
import StoreKit
import UIKit

/// Compras de Apple para 3678% Pro (StoreKit 2).
///
/// La transacción NO se da por terminada (`finish`) hasta que el servidor de 3678% ha verificado la firma
/// de Apple y ha activado Pro. Si la app se cierra antes, StoreKit la vuelve a entregar al abrir y la web
/// la reenvía al servidor: nadie paga sin recibir Pro.
@objc(P3678StorePlugin)
public class P3678StorePlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "P3678StorePlugin"
    public let jsName = "P3678Store"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "getProducts", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "purchase", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "finish", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "entitlements", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "restore", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "manageSubscriptions", returnType: CAPPluginReturnPromise)
    ]

    private var updatesTask: Task<Void, Never>?

    override public func load() {
        // Renovaciones, compras hechas en otro dispositivo o aprobadas más tarde (Compra aplazada, «Ask to Buy»)
        updatesTask = Task.detached { [weak self] in
            for await result in Transaction.updates {
                guard let self = self else { return }
                if let data = self.payload(result) { self.notifyListeners("transaction", data: data) }
            }
        }
    }

    deinit { updatesTask?.cancel() }

    // Datos de una transacción verificada por StoreKit. El servidor vuelve a verificar la firma (jws).
    private func payload(_ result: VerificationResult<Transaction>) -> [String: Any]? {
        guard case .verified(let t) = result else { return nil }
        var d: [String: Any] = [
            "jws": result.jwsRepresentation,
            "productId": t.productID,
            "transactionId": String(t.id),
            "originalTransactionId": String(t.originalID)
        ]
        if let exp = t.expirationDate { d["expires"] = exp.timeIntervalSince1970 * 1000 }
        if t.revocationDate != nil { d["revoked"] = true }
        return d
    }

    private static func unitName(_ u: Product.SubscriptionPeriod.Unit) -> String {
        switch u {
        case .day: return "day"
        case .week: return "week"
        case .month: return "month"
        case .year: return "year"
        @unknown default: return "unknown"
        }
    }

    @objc func getProducts(_ call: CAPPluginCall) {
        let ids = call.getArray("ids", String.self) ?? []
        Task {
            do {
                let products = try await Product.products(for: ids)
                var out: [[String: Any]] = []
                for p in products {
                    var d: [String: Any] = [
                        "id": p.id,
                        "title": p.displayName,
                        "description": p.description,
                        "displayPrice": p.displayPrice,
                        "price": NSDecimalNumber(decimal: p.price).doubleValue
                    ]
                    if let sub = p.subscription {
                        d["periodUnit"] = Self.unitName(sub.subscriptionPeriod.unit)
                        d["periodValue"] = sub.subscriptionPeriod.value
                        if let intro = sub.introductoryOffer {
                            d["introEligible"] = await sub.isEligibleForIntroOffer
                            d["introDays"] = intro.period.unit == .day ? intro.period.value : (intro.period.unit == .week ? intro.period.value * 7 : 0)
                            d["introFree"] = intro.paymentMode == .freeTrial
                        }
                    }
                    out.append(d)
                }
                call.resolve(["products": out])
            } catch {
                call.reject("No se han podido cargar los productos: \(error.localizedDescription)", "productos")
            }
        }
    }

    @objc func purchase(_ call: CAPPluginCall) {
        guard let productId = call.getString("productId"),
              let tokenString = call.getString("accountToken"),
              let token = UUID(uuidString: tokenString) else {
            call.reject("Faltan datos de la compra", "datos")
            return
        }
        Task {
            do {
                guard let product = try await Product.products(for: [productId]).first else {
                    call.reject("Ese plan no está disponible ahora", "producto")
                    return
                }
                // La cuenta de 3678% va dentro de la compra: el servidor solo da Pro a ese usuario
                let result = try await product.purchase(options: [.appAccountToken(token)])
                switch result {
                case .success(let verification):
                    if let data = self.payload(verification) { call.resolve(data) }
                    else { call.reject("Apple no ha podido verificar la compra", "no_verificada") }
                case .userCancelled:
                    call.resolve(["cancelled": true])
                case .pending:
                    call.resolve(["pending": true])
                @unknown default:
                    call.resolve(["cancelled": true])
                }
            } catch {
                call.reject("No se ha podido completar la compra: \(error.localizedDescription)", "compra")
            }
        }
    }

    @objc func finish(_ call: CAPPluginCall) {
        guard let idString = call.getString("transactionId"), let id = UInt64(idString) else {
            call.reject("Falta la transacción", "datos")
            return
        }
        Task {
            for await result in Transaction.unfinished {
                if case .verified(let t) = result, t.id == id {
                    await t.finish()
                    call.resolve(["finished": true])
                    return
                }
            }
            call.resolve(["finished": false])
        }
    }

    // Suscripciones vigentes (y compras pendientes de terminar), para sincronizar con el servidor al abrir
    @objc func entitlements(_ call: CAPPluginCall) {
        Task {
            var out: [[String: Any]] = []
            var seen = Set<String>()
            for await result in Transaction.currentEntitlements {
                if let d = self.payload(result), let id = d["transactionId"] as? String, !seen.contains(id) { out.append(d); seen.insert(id) }
            }
            for await result in Transaction.unfinished {
                if let d = self.payload(result), let id = d["transactionId"] as? String, !seen.contains(id) { out.append(d); seen.insert(id) }
            }
            call.resolve(["transactions": out])
        }
    }

    // «Restaurar compras» (Apple lo exige): sincroniza con el App Store y devuelve lo vigente
    @objc func restore(_ call: CAPPluginCall) {
        Task {
            do { try await AppStore.sync() } catch {
                call.reject("No se ha podido restaurar: \(error.localizedDescription)", "restaurar")
                return
            }
            self.entitlements(call)
        }
    }

    @objc func manageSubscriptions(_ call: CAPPluginCall) {
        Task { @MainActor in
            guard let scene = self.bridge?.viewController?.view.window?.windowScene else {
                if let url = URL(string: "https://apps.apple.com/account/subscriptions") { _ = await UIApplication.shared.open(url) }
                call.resolve()
                return
            }
            do { try await AppStore.showManageSubscriptions(in: scene) } catch { /* el usuario la cierra */ }
            call.resolve()
        }
    }
}
