// swift-tools-version: 5.9
import PackageDescription

let package = Package(
    name: "P3678Store",
    platforms: [.iOS(.v15)],
    products: [
        .library(name: "P3678Store", targets: ["P3678StorePlugin"])
    ],
    dependencies: [
        .package(url: "https://github.com/ionic-team/capacitor-swift-pm.git", from: "8.0.0")
    ],
    targets: [
        .target(
            name: "P3678StorePlugin",
            dependencies: [
                .product(name: "Capacitor", package: "capacitor-swift-pm"),
                .product(name: "Cordova", package: "capacitor-swift-pm")
            ],
            path: "ios/Sources/P3678StorePlugin")
    ]
)
