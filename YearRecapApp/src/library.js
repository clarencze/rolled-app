// Reads the phone's photo library from a day until now. Read only, nothing leaves the phone.
import { AssetField, getPermissionsAsync, MediaSubtype, MediaType, Query, requestPermissionsAsync } from 'expo-media-library';

// Whether photo access was given before. Never shows a question.
export const hasAccess = () => getPermissionsAsync().then((p) => p.granted, () => false);

export async function readLibrary(from) {
  const permission = await requestPermissionsAsync();
  const access = permission.accessPrivileges ?? (permission.granted ? 'all' : 'none');
  if (!permission.granted) return { access: 'none', items: [] };
  const found = await new Query()
    .gte(AssetField.CREATION_TIME, from)
    .orderBy(AssetField.CREATION_TIME)
    .exeForMetadata();
  const kind = (a) => (a.mediaType === MediaType.VIDEO ? (a.mediaSubtypes?.includes(MediaSubtype.SCREEN_RECORDING) ? 'recording' : 'video') : a.mediaType !== MediaType.IMAGE ? 'other' : a.mediaSubtypes?.includes(MediaSubtype.SCREENSHOT) ? 'screenshot' : 'photo');
  return { access, items: found.map((a) => ({ id: a.id, src: a.id, time: a.creationTime, kind: kind(a), favorite: a.isFavorite, shape: `${a.width}x${a.height}`, seconds: a.duration })) };
}
