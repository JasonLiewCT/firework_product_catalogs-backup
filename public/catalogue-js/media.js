export const MEDIA_PATH = "2026/media/";
const R2_URL = "https://pub-69562cc3ae614dac8573bd52b70b1f6e.r2.dev/";

const getProductFilename = product => encodeURIComponent(product.code.trim());

export const getProductImage = product => `${R2_URL}images/${getProductFilename(product)}.jpg`;
export const getProductVideo = product => `${R2_URL}videos/${getProductFilename(product)}.mp4`;