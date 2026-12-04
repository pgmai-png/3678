// Puente nativo de la app de iPhone. Expone la misma interfaz que el APK de Android (window.AndroidApp:
// recordatorio, día cumplido, «app de tienda») más las compras de Apple (iap), para que app.js no cambie.
// Solo se carga dentro de la app de iOS (lo añade ios-app/scripts/copy-web.mjs).
(function () {
  'use strict';
  var C = window.Capacitor;
  if (!C || typeof C.isNativePlatform !== 'function' || !C.isNativePlatform()) return;
  var LN = C.registerPlugin('LocalNotifications');
  var Store = C.registerPlugin('P3678Store');

  // ── Recordatorio diario: avisos de los próximos 14 días, saltando hoy si ya está cumplido ──
  var BASE_ID = 3678000, DAYS = 14;
  var notifGranted = false;
  var hour = localStorage.getItem('p3678_ios_hour');
  hour = hour === null ? null : Number(hour);
  var metDay = localStorage.getItem('p3678_ios_met') || '';
  var madridDay = function (d) {
    return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Madrid', year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
  };
  function ids() { var a = []; for (var i = 0; i < DAYS; i++) a.push({ id: BASE_ID + i }); return a; }
  function reschedule() {
    return LN.cancel({ notifications: ids() }).catch(function () {}).then(function () {
      if (hour === null || !notifGranted) return;
      var now = new Date(), list = [];
      for (var i = 0; i < DAYS; i++) {
        var at = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i, hour, 0, 0);
        if (at <= now) continue;
        if (madridDay(at) === metDay) continue; // hoy ya cumplido: sin aviso
        list.push({ id: BASE_ID + i, title: '3678% · tu 1% de hoy', body: 'Aún estás a tiempo de sumar tus 50 XP de hoy.', schedule: { at: at, allowWhileIdle: true } });
      }
      if (list.length) return LN.schedule({ notifications: list });
    }).catch(function () {});
  }
  LN.checkPermissions().then(function (p) { notifGranted = p.display === 'granted'; reschedule(); }).catch(function () {});

  function askThen(fn) {
    LN.requestPermissions().then(function (p) { notifGranted = p.display === 'granted'; if (notifGranted) fn(); }).catch(function () {});
  }

  // ── Compras de Apple ──
  var txListeners = [];
  Store.addListener('transaction', function (t) { txListeners.forEach(function (f) { try { f(t); } catch (e) { /* sigue */ } }); });

  var bridge = {
    isNativeApp: function () { return true; },
    isStoreBuild: function () { return true; },
    platform: function () { return 'ios'; },
    hasNotificationPermission: function () { return notifGranted; },
    scheduleDailyReminder: function (h) {
      if (!(h >= 0 && h <= 23)) return false;
      hour = h; localStorage.setItem('p3678_ios_hour', String(h));
      if (!notifGranted) { askThen(reschedule); return false; }
      reschedule(); return true;
    },
    cancelDailyReminder: function () {
      hour = null; localStorage.removeItem('p3678_ios_hour');
      LN.cancel({ notifications: ids() }).catch(function () {});
    },
    showTestNotification: function () {
      var send = function () {
        LN.schedule({ notifications: [{ id: BASE_ID + 99, title: '3678% · prueba', body: 'Así te llegará el recordatorio diario.', schedule: { at: new Date(Date.now() + 1500) } }] }).catch(function () {});
      };
      if (!notifGranted) { askThen(send); return false; }
      send(); return true;
    },
    setTodayMet: function (day) {
      metDay = day || ''; localStorage.setItem('p3678_ios_met', metDay);
      reschedule();
    },
    iap: {
      available: true,
      getProducts: function (idsList) { return Store.getProducts({ ids: idsList }).then(function (r) { return r.products || []; }); },
      purchase: function (productId, accountToken) { return Store.purchase({ productId: productId, accountToken: accountToken }); },
      finish: function (transactionId) { return Store.finish({ transactionId: String(transactionId) }); },
      entitlements: function () { return Store.entitlements().then(function (r) { return r.transactions || []; }); },
      restore: function () { return Store.restore().then(function (r) { return r.transactions || []; }); },
      manage: function () { return Store.manageSubscriptions(); },
      onTransaction: function (f) { txListeners.push(f); }
    }
  };
  window.NativeApp = bridge;
  window.AndroidApp = bridge; // app.js detecta la app nativa por este nombre (compartido con Android)
})();
