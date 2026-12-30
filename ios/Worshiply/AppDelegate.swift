import UIKit
import UserNotifications

@main
final class AppDelegate: UIResponder, UIApplicationDelegate, UNUserNotificationCenterDelegate {
    func application(_ application: UIApplication, didFinishLaunchingWithOptions options: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
        UNUserNotificationCenter.current().delegate = self
        Reminders.registerBackgroundTopUp()
        return true
    }

    func userNotificationCenter(_ center: UNUserNotificationCenter, willPresent notification: UNNotification) async -> UNNotificationPresentationOptions {
        [.banner, .list, .sound]
    }

    @MainActor
    func userNotificationCenter(_ center: UNUserNotificationCenter, didReceive response: UNNotificationResponse) async {
        guard let page = response.notification.request.content.userInfo["page"] as? String else { return }
        SceneDelegate.current?.web.open(page: page)
    }
}

final class SceneDelegate: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?
    let web = WebViewController()

    static var current: SceneDelegate? {
        UIApplication.shared.connectedScenes.compactMap { $0.delegate as? SceneDelegate }.first
    }

    func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options: UIScene.ConnectionOptions) {
        guard let scene = scene as? UIWindowScene else { return }
        // Opened from the widget or by holding down the app icon: go straight to that page.
        if let url = options.urlContexts.first?.url { open(url) }
        if let item = options.shortcutItem { web.open(page: item.type) }
        let w = UIWindow(windowScene: scene)
        w.rootViewController = web
        w.makeKeyAndVisible()
        window = w
    }

    func scene(_ scene: UIScene, openURLContexts contexts: Set<UIOpenURLContext>) {
        if let url = contexts.first?.url { open(url) }
    }
    func windowScene(_ scene: UIWindowScene, performActionFor item: UIApplicationShortcutItem, completionHandler: @escaping (Bool) -> Void) {
        web.open(page: item.type)
        completionHandler(true)
    }
    func sceneDidBecomeActive(_ scene: UIScene) {
        Reminders.reschedule()
        web.becameActive()
    }
    func sceneDidEnterBackground(_ scene: UIScene) {
        Reminders.requestBackgroundTopUp()
    }

    /// worshiply://prayer.html
    private func open(_ url: URL) { if let page = url.host { web.open(page: page) } }
}
