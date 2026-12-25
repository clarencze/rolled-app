// Browsers cannot read a photo library, so the preview only has the made-up photos.
export const hasAccess = async () => false;
export async function readLibrary() {
  return { access: 'none', items: [] };
}
