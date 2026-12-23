import SwiftUI
import UserNotifications

@main
struct HoofixApp: App {
    @UIApplicationDelegateAdaptor(AppDelegate.self) private var delegate
    @State private var app = AppModel.shared

    var body: some Scene {
        WindowGroup {
            RootView()
                .environment(app)
                .environment(\.colorScheme, .light)
                .preferredColorScheme(app.darkTop > 0 ? .dark : .light) // only so the clock and battery turn white
                .dynamicTypeSize(...DynamicTypeSize.accessibility1)
                .tint(Brand.ink)
                .task { await app.start() }
        }
    }
}

/// Notifications still arrive through the older app delegate.
final class AppDelegate: NSObject, UIApplicationDelegate, UNUserNotificationCenterDelegate {
    func application(_ application: UIApplication, didFinishLaunchingWithOptions options: [UIApplication.LaunchOptionsKey: Any]? = nil) -> Bool {
        UNUserNotificationCenter.current().delegate = self
        return true
    }

    func application(_ application: UIApplication, didRegisterForRemoteNotificationsWithDeviceToken token: Data) {
        Task { await Notifications.save(token) }
    }

    nonisolated func userNotificationCenter(_ center: UNUserNotificationCenter, willPresent notification: UNNotification) async -> UNNotificationPresentationOptions {
        [.banner, .list, .sound]
    }

    nonisolated func userNotificationCenter(_ center: UNUserNotificationCenter, didReceive response: UNNotificationResponse) async {
        let info = response.notification.request.content.userInfo
        var link: [String: String] = [:]
        for key in ["screen", "id"] { link[key] = info[key] as? String }
        await MainActor.run { [link] in AppModel.shared.open(link) }
    }
}
