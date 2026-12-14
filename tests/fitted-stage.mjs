import assert from 'node:assert/strict';

export async function captureFittedStage(page, path) {
  const box = await page.locator('#game-root canvas').last().boundingBox();
  const {width, height} = page.viewportSize();
  assert.ok(Math.abs(box.width - box.height * 1672 / 941) <= 1.5);
  assert.ok(Math.abs(box.x * 2 + box.width - width) <= 1);
  assert.ok(Math.abs(box.y * 2 + box.height - height) <= 1);
  const bytes = await page.screenshot({path});
  const uniform = await page.evaluate(async ({png, box}) => {
    const raw = Uint8Array.from(atob(png), char => char.charCodeAt(0));
    const image = await createImageBitmap(new Blob([raw], {type:'image/png'}));
    const canvas = new OffscreenCanvas(image.width,image.height);
    const ctx = canvas.getContext('2d');
    ctx.drawImage(image,0,0);
    const expected = getComputedStyle(document.body).backgroundColor.match(/\d+/g).slice(0,3).map(Number);
    const sides = box.x > 2;
    const inset = Math.min(20, Math.floor((sides ? box.x : box.y) / 2));
    return [.12,.5,.88].every(t => [inset,(sides ? image.width : image.height)-inset-1].every(edge => {
      const x = sides ? edge : Math.floor(t * image.width);
      const y = sides ? Math.floor(t * image.height) : edge;
      return expected.every((value,i) => ctx.getImageData(x,y,1,1).data[i] === value);
    }));
  }, {png:bytes.toString('base64'), box});
  assert.ok(uniform, 'Unused viewport space is a single matte around the intact painting');
  return bytes;
}
