import Foundation

/// Prayer times worked out by the site's own code (assets/js/core.js) and handed to the app, so the
/// widget and the reminders always match what the pages show. There is no prayer maths in Swift on purpose.
struct PrayerData: Codable, Equatable {
    struct Day: Codable, Equatable {
        /// "2026-12-30"
        let date: String
        /// Seconds since 1970, in the order of `Prayer.allCases`.
        let times: [Double]
    }
    struct Reminders: Codable, Equatable {
        let on: Bool
        let prayers: [String]
        /// Minutes before the prayer; 0 = at the adhan.
        let before: Int
    }

    let place: String
    let clock24: Bool
    let reminders: Reminders
    let days: [Day]

    enum Prayer: String, CaseIterable {
        case fajr, sunrise, dhuhr, asr, maghrib, isha
        var name: String { rawValue.capitalized }
    }
    struct Moment: Equatable { let prayer: Prayer; let date: Date }

    // MARK: Saved where both the app and the widget can read it

    static let group = "group.app.worshiply"
    private static let key = "prayer-data"

    static func load() -> PrayerData? {
        guard let raw = UserDefaults(suiteName: group)?.data(forKey: key) else { return nil }
        return try? JSONDecoder().decode(PrayerData.self, from: raw)
    }
    func save() {
        guard let raw = try? JSONEncoder().encode(self) else { return }
        UserDefaults(suiteName: Self.group)?.set(raw, forKey: Self.key)
    }

    // MARK: Reading it

    private func moments(_ day: Day) -> [Moment] {
        zip(Prayer.allCases, day.times).map { Moment(prayer: $0, date: Date(timeIntervalSince1970: $1)) }
    }
    /// The day's times (sunrise included), or nil once the saved days have run out.
    func times(on date: Date, calendar: Calendar = .current) -> [Moment]? {
        let c = calendar.dateComponents([.year, .month, .day], from: date)
        let key = String(format: "%04d-%02d-%02d", c.year ?? 0, c.month ?? 0, c.day ?? 0)
        return days.first { $0.date == key }.map(moments)
    }
    /// The prayers still to come, soonest first (sunrise isn't a prayer).
    func upcoming(after now: Date) -> [Moment] {
        days.flatMap(moments).filter { $0.prayer != .sunrise && $0.date > now }.sorted { $0.date < $1.date }
    }
    func clock(_ date: Date) -> String {
        let f = DateFormatter()
        f.locale = Locale(identifier: "en_US_POSIX")
        f.dateFormat = clock24 ? "HH:mm" : "h:mm a"
        return f.string(from: date)
    }

    // MARK: Reminders

    struct Reminder: Equatable { let at: Date; let title: String; let body: String }

    /// The next reminders to hand to iOS, worded like the site's own (checkReminders in core.js).
    func reminders(after now: Date, limit: Int) -> [Reminder] {
        guard reminders.on else { return [] }
        let before = reminders.before
        return upcoming(after: now)
            .filter { reminders.prayers.contains($0.prayer.rawValue) }
            .map { m in
                Reminder(at: m.date.addingTimeInterval(-Double(before) * 60),
                         title: before > 0 ? "\(m.prayer.name) in \(before) minutes" : "It's time for \(m.prayer.name)",
                         body: "\(m.prayer.name) \(before > 0 ? "begins" : "began") at \(clock(m.date)) in \(place).")
            }
            .filter { $0.at > now }
            .prefix(limit).map { $0 }
    }
}
