// Reminders and events, in the Mac's own apps. macOS asks the person the first time each is needed.
// Adding an event and seeing what's planned are two permissions. The second is only asked for once they turn it on.
import EventKit

struct DatedTask: Decodable {
  let title: String
  /// Their own time. An hour is missing when they didn't give one.
  let year: Int
  let month: Int
  let day: Int
  let hour: Int?
  let minute: Int?
  let every: String?
  let minutes: Int?
  let place: String?
  let alertMinutes: Int?
}

struct AddResult: Encodable {
  enum How: String, Encodable { case added, notAllowed, failed }
  let how: How
  /// An event has one only when we may see the calendar. Otherwise it can't be found again.
  var id: String?
}

private let answersWithin: DispatchTimeInterval = .seconds(120)

/// Waits for the person to answer macOS. Call off the main thread.
private func ask(_ request: (@escaping @Sendable (Bool, Error?) -> Void) -> Void) -> Bool {
  let answered = DispatchSemaphore(value: 0)
  let allowed = Allowed()
  request { isAllowed, _ in
    allowed.value = isAllowed
    answered.signal()
  }
  return answered.wait(timeout: .now() + answersWithin) == .success && allowed.value
}

private final class Allowed: @unchecked Sendable { var value = false }

private func dayOf(_ task: DatedTask) -> DateComponents {
  DateComponents(calendar: .current, year: task.year, month: task.month, day: task.day, hour: task.hour, minute: task.hour == nil ? nil : task.minute ?? 0)
}

private func rule(_ every: String?) -> EKRecurrenceRule? {
  switch every {
  case "day": EKRecurrenceRule(recurrenceWith: .daily, interval: 1, end: nil)
  case "week": EKRecurrenceRule(recurrenceWith: .weekly, interval: 1, end: nil)
  case "month": EKRecurrenceRule(recurrenceWith: .monthly, interval: 1, end: nil)
  case "year": EKRecurrenceRule(recurrenceWith: .yearly, interval: 1, end: nil)
  case "weekday":
    EKRecurrenceRule(
      recurrenceWith: .weekly, interval: 1,
      daysOfTheWeek: [.monday, .tuesday, .wednesday, .thursday, .friday].map { EKRecurrenceDayOfWeek($0) },
      daysOfTheMonth: nil, monthsOfTheYear: nil, weeksOfTheYear: nil, daysOfTheYear: nil, setPositions: nil, end: nil)
  default: nil
  }
}

func addReminder(_ task: DatedTask) -> AddResult {
  let store = EKEventStore()
  guard ask(store.requestFullAccessToReminders) else { return AddResult(how: .notAllowed) }
  guard let list = store.defaultCalendarForNewReminders() else { return AddResult(how: .failed) }
  let reminder = EKReminder(eventStore: store)
  reminder.title = task.title
  reminder.calendar = list
  reminder.dueDateComponents = dayOf(task)
  if task.hour != nil, let due = dayOf(task).date { reminder.addAlarm(EKAlarm(absoluteDate: due)) }
  if let every = rule(task.every) { reminder.addRecurrenceRule(every) }
  do { try store.save(reminder, commit: true) } catch { return AddResult(how: .failed) }
  return AddResult(how: .added, id: reminder.calendarItemIdentifier)
}

func removeReminder(_ id: String) -> Bool {
  let store = EKEventStore()
  guard let reminder = store.calendarItem(withIdentifier: id) as? EKReminder else { return false }
  return (try? store.remove(reminder, commit: true)) != nil
}

func addEvent(_ task: DatedTask) -> AddResult {
  let store = EKEventStore()
  guard ask(store.requestWriteOnlyAccessToEvents) else { return AddResult(how: .notAllowed) }
  guard let calendar = store.defaultCalendarForNewEvents, let start = dayOf(task).date else { return AddResult(how: .failed) }
  let event = EKEvent(eventStore: store)
  event.title = task.title
  event.calendar = calendar
  event.startDate = start
  event.isAllDay = task.hour == nil
  event.endDate = event.isAllDay ? start : start.addingTimeInterval(Double(task.minutes ?? 60) * 60)
  event.location = task.place
  if let alert = task.alertMinutes, !event.isAllDay { event.addAlarm(EKAlarm(relativeOffset: -Double(alert) * 60)) }
  if let every = rule(task.every) { event.addRecurrenceRule(every) }
  do { try store.save(event, span: .futureEvents, commit: true) } catch { return AddResult(how: .failed) }
  return AddResult(how: .added, id: mayReadCalendar(asking: false) == .yes ? event.eventIdentifier : nil)
}

func removeEvent(_ id: String) -> Bool {
  let store = EKEventStore()
  guard mayReadCalendar(asking: false) == .yes, let event = store.event(withIdentifier: id) else { return false }
  return (try? store.remove(event, span: .futureEvents, commit: true)) != nil
}

func mayReadCalendar(asking: Bool) -> MayRead {
  switch EKEventStore.authorizationStatus(for: .event) {
  case .fullAccess: return .yes
  case .denied, .restricted: return .no
  default: return asking ? (ask(EKEventStore().requestFullAccessToEvents) ? .yes : .no) : .unasked
  }
}

struct Between: Decodable {
  /// In milliseconds, as JavaScript counts.
  let from: Double
  let to: Double
}

struct PlannedEvent: Encodable {
  let id: String
  let title: String
  let from: Double
  let to: Double
  let isAllDay: Bool
  let place: String?
  /// Holidays, birthdays, a team's games: there to know, not something they said yes to.
  let isOthers: Bool
}

/// What's planned between two moments, the first first. Called off or turned down is left out.
func planned(_ between: Between) -> [PlannedEvent]? {
  guard mayReadCalendar(asking: false) == .yes else { return nil }
  let store = EKEventStore()
  func date(_ at: Double) -> Date { Date(timeIntervalSince1970: at / 1000) }
  let found = store.events(matching: store.predicateForEvents(withStart: date(between.from), end: date(between.to), calendars: nil))
  return found
    .filter { $0.status != .canceled && $0.attendees?.first(where: \.isCurrentUser)?.participantStatus != .declined }
    .sorted { $0.startDate < $1.startDate }
    .map {
      PlannedEvent(
        id: $0.eventIdentifier ?? "", title: $0.title ?? "", from: $0.startDate.timeIntervalSince1970 * 1000, to: $0.endDate.timeIntervalSince1970 * 1000,
        isAllDay: $0.isAllDay, place: $0.location, isOthers: $0.calendar.type == .birthday || $0.calendar.type == .subscription)
    }
}
