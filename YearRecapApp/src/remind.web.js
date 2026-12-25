// The PC preview only shows the switch, and no notifications.
export const isReminding = async () => false;
export const setReminding = async (on) => (on ? 'on' : 'off');
export const askToNotify = async () => true;
export const tellWhenReady = () => {};
export const forgetReady = () => {};
