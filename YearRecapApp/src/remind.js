// The Sunday reminder, and the note that a roll is ready. The phone shows both by itself, nothing is sent anywhere.
import * as Notifications from 'expo-notifications';

const ID = 'rolled-sunday';
Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
});

export async function isReminding() {
  try {
    const [{ granted }, list] = await Promise.all([Notifications.getPermissionsAsync(), Notifications.getAllScheduledNotificationsAsync()]);
    return granted && list.some((n) => n.identifier === ID);
  } catch {
    return false;
  }
}

// The phone only shows its question the first time.
export const askToNotify = () => Notifications.requestPermissionsAsync({ ios: { allowAlert: true, allowSound: false, allowBadge: false } }).then((p) => p.granted, () => false);

const readyId = (key) => `rolled-ready-${key}`;
export const forgetReady = (key) => Notifications.cancelScheduledNotificationAsync(readyId(key)).catch(() => {});
// Replaces the one that was set for this roll before.
export const tellWhenReady = (key, title, seconds) => Notifications.scheduleNotificationAsync({
  identifier: readyId(key),
  content: { title: `${title} is developed`, body: 'Your roll is ready. Come see it.' },
  trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds },
}).catch(() => {});

// Gives back 'on', 'off', or 'blocked' when the phone does not allow it.
export async function setReminding(on) {
  if (!on) {
    await Notifications.cancelScheduledNotificationAsync(ID);
    return 'off';
  }
  if (!(await askToNotify())) return 'blocked';
  await Notifications.scheduleNotificationAsync({
    identifier: ID,
    content: { title: 'Your week is on film', body: 'Come see how it turned out.' },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.WEEKLY, weekday: 1, hour: 18, minute: 0 },
  });
  return 'on';
}
