// Avatarer: egne tegninger, eller et bilde brukeren har valgt.
// Lagres på profilen som nøkkelen til tegningen, eller som et lite JPEG-bilde (data-URL).

const EYES = '<circle cx="9.5" cy="13" r="1" fill="currentColor" stroke="none"/><circle cx="14.5" cy="13" r="1" fill="currentColor" stroke="none"/>';

// 24×24 linjer, som ikonene ellers. Nøklene lagres, så de må aldri endres.
export const AVATARS = {
  katt: { label: 'Katt', svg: `<path d="M5 13V5l4 3a9 9 0 0 1 6 0l4-3v8a7 7 0 0 1-14 0Z"/>${EYES}<path d="M10.8 16l1.2 1 1.2-1"/>` },
  bjorn: { label: 'Bjørn', svg: `<path d="M6.3 9.2a2.8 2.8 0 1 1 3.4-3.4M17.7 9.2a2.8 2.8 0 1 0-3.4-3.4"/><circle cx="12" cy="13" r="7.5"/>${EYES}<path d="M10.5 16h3"/>` },
  kanin: { label: 'Kanin', svg: `<path d="M9.8 9.3C7.5 7.5 6.8 3 8.3 2.6S11.5 5.5 11.3 9M14.2 9.300C16.5 7.5 17.2 3 15.7 2.600S12.5 5.5 12.7 9"/><circle cx="12" cy="15" r="6.2"/><circle cx="9.8" cy="14.5" r="1" fill="currentColor" stroke="none"/><circle cx="14.2" cy="14.5" r="1" fill="currentColor" stroke="none"/><path d="M11 17.500h2"/>` },
  rev: { label: 'Rev', svg: `<path d="M4.5 4.5 9 7.500h6l4.5-3v7L12 20.5 4.5 11.500Z"/><circle cx="9.2" cy="12" r="1" fill="currentColor" stroke="none"/><circle cx="14.8" cy="12" r="1" fill="currentColor" stroke="none"/><circle cx="12" cy="17.3" r="1" fill="currentColor" stroke="none"/>` },
  ugle: { label: 'Ugle', svg: '<path d="M5 4.500c2 1.5 4 2 7 2s5-.5 7-2V13a7 7 0 0 1-14 0Z"/><circle cx="9.2" cy="11.5" r="2.2"/><circle cx="14.8" cy="11.5" r="2.2"/><path d="M11 15l1 1.5 1-1.5"/>' },
  pingvin: { label: 'Pingvin', svg: `<path d="M5 20.500V11a7 7 0 0 1 14 0v9.500Z"/><path d="M8 20.500V13a2.3 2.3 0 0 1 4-1.5 2.3 2.3 0 0 1 4 1.500v7.5"/><circle cx="9.9" cy="13" r=".9" fill="currentColor" stroke="none"/><circle cx="14.1" cy="13" r=".9" fill="currentColor" stroke="none"/><path d="M11 15.500h2l-1 1.500Z"/>` },
  frosk: { label: 'Frosk', svg: '<path d="M6 9.500a2.7 2.7 0 1 1 4.7-1.200h2.600A2.7 2.7 0 1 1 18 9.500c1.5 1.2 2.5 2.7 2.5 4.5 0 3.5-3.8 5.5-8.5 5.500S3.5 17.5 3.5 14c0-1.8 1-3.3 2.5-4.500Z"/><circle cx="8" cy="7.8" r=".9" fill="currentColor" stroke="none"/><circle cx="16" cy="7.8" r=".9" fill="currentColor" stroke="none"/><path d="M8 14.500c2.4 1.7 5.6 1.7 8 0"/>' }
};

const svg = (paths, size) =>
  `<svg class="icon" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;

const PERSON = '<circle cx="12" cy="8.5" r="4"/><path d="M4.5 20a7.5 7.5 0 0 1 15 0"/>';
const CAMERA = '<path d="M4 8h3.500L9 5.500h6L16.5 8H20v11H4Z"/><circle cx="12" cy="13" r="3.2"/>';
const PHOTO = /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/;

export const isPhoto = value => PHOTO.test(value ?? '');

/** Innholdet i sirkelen: bildet, tegningen, eller en nøytral figur. */
function face(value, size) {
  if (isPhoto(value)) return `<img src="${value}" alt="">`;
  return svg(AVATARS[value]?.svg ?? PERSON, size);
}

export const avatar = (profile, size = 26) => `<span class="avatar" aria-hidden="true">${face(profile?.avatar, size)}</span>`;

const PHOTO_PX = 160;
const MAX_CHARS = 14000; // en post i databasen kan være på 20 000 tegn

/** Beskjærer et bilde til et lite kvadrat. Kaster hvis filen ikke er et bilde. */
async function shrink(file) {
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const side = Math.min(image.naturalWidth, image.naturalHeight);
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = PHOTO_PX;
    canvas.getContext('2d').drawImage(image,
      (image.naturalWidth - side) / 2, (image.naturalHeight - side) / 2, side, side, 0, 0, PHOTO_PX, PHOTO_PX);
    for (let quality = 0.85; quality > 0.1; quality -= 0.15) {
      const data = canvas.toDataURL('image/jpeg', quality);
      if (data.length <= MAX_CHARS) return data;
    }
    throw new Error('Bildet ble for stort');
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Velgeren i skjemaet. Den siste ruten er et eget bilde. */
export function avatarPicker(selected) {
  const photo = isPhoto(selected);
  const option = (value, label, content, checked) => `
    <label class="avatar-option">
      <input type="radio" name="avatar" value="${value}" ${checked ? 'checked' : ''}>
      <span class="avatar">${content}</span>
      <span class="visually-hidden">${label}</span>
    </label>`;
  return `
    <fieldset class="choice field">
      <legend class="field-label">Avatar</legend>
      <div class="avatar-grid">
        ${Object.entries(AVATARS).map(([key, { label, svg: paths }]) => option(key, label, svg(paths, 34), key === selected)).join('')}
        ${option(photo ? selected : '', 'Eget bilde', photo ? face(selected) : svg(CAMERA, 28), photo)}
      </div>
      <input type="file" accept="image/*" data-photo hidden>
    </fieldset>`;
}

/** Den siste ruten åpner bildevelgeren. Avbrytes den, står det forrige valget. */
export function bindAvatarPicker(root, onError) {
  const file = root.querySelector('[data-photo]');
  const option = root.querySelector('.avatar-option:last-child');
  const input = option.querySelector('input');
  option.addEventListener('click', e => {
    e.preventDefault();
    file.click();
  });
  file.addEventListener('change', async () => {
    if (!file.files[0]) return;
    try {
      const data = await shrink(file.files[0]);
      input.value = data;
      input.checked = true;
      option.querySelector('.avatar').innerHTML = face(data);
    } catch {
      onError('Bildet kunne ikke brukes. Prøv et annet.');
    } finally {
      file.value = '';
    }
  });
}
