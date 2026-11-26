export const ugx = (n) => 'UGX ' + Number(n).toLocaleString('en-UG');
export const day = (d) => new Date(d).toLocaleString('en-UG', { dateStyle: 'medium', timeStyle: 'short' });
export const formData = (form) => Object.fromEntries(new FormData(form));
// Database paths like "images/x.png" are served from /public.
export const src = (url) => (url?.startsWith('images/') ? '/' + url : url);
