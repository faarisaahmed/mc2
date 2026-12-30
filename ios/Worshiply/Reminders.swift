import BackgroundTasks
import UserNotifications

/// Prayer reminders that arrive even when the app is closed.
/// iOS keeps at most 64 waiting per app, so the next 60 are set and topped up each time the app opens
/// and, when iOS allows it, in the background.
enum Reminders {
    static let taskID = "app.worshiply.refresh"
    private static let limit = 60

    static func reschedule(now: Date = Date()) {
        let center = UNUserNotificationCenter.current()
        let list = PrayerData.load()?.reminders(after: now, limit: limit) ?? []
        // Fixed ids: setting one again replaces it, so there is never a moment with no reminders.
        center.removePendingNotificationRequests(withIdentifiers: (list.count..<limit).map { "prayer-\($0)" } + (list.isEmpty ? ["top-up"] : []))
        for (i, r) in list.enumerated() { add("prayer-\(i)", r.title, r.body, at: r.at) }
        if let last = list.last {
            add("top-up", "Open Worshiply", "Open the app to keep your prayer reminders coming.", at: last.at.addingTimeInterval(60))
        }
    }

    private static func add(_ id: String, _ title: String, _ body: String, at date: Date) {
        let c = UNMutableNotificationContent()
        c.title = title; c.body = body; c.sound = .default
        c.threadIdentifier = "prayer"; c.userInfo = ["page": "prayer.html"]
        // An exact moment, not a clock time, so it stays right when someone travels.
        let trigger = UNTimeIntervalNotificationTrigger(timeInterval: max(1, date.timeIntervalSinceNow), repeats: false)
        UNUserNotificationCenter.current().add(UNNotificationRequest(identifier: id, content: c, trigger: trigger))
    }

    static func show(title: String, body: String, tag: String) {
        let c = UNMutableNotificationContent()
        c.title = title; c.body = body; c.sound = .default
        UNUserNotificationCenter.current().add(UNNotificationRequest(identifier: tag, content: c, trigger: nil))
    }

    static func registerBackgroundTopUp() {
        BGTaskScheduler.shared.register(forTaskWithIdentifier: taskID, using: .main) { task in
            requestBackgroundTopUp()
            reschedule()
            task.setTaskCompleted(success: true)
        }
    }
    static func requestBackgroundTopUp() {
        let r = BGAppRefreshTaskRequest(identifier: taskID)
        r.earliestBeginDate = Date(timeIntervalSinceNow: 24 * 3600)
        try? BGTaskScheduler.shared.submit(r)
    }
}
