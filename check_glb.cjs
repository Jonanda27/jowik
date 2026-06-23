const fs = require('fs');
try {
  const buffer = fs.readFileSync('public/T-REX.glb');
  const chunkLength = buffer.readUInt32LE(12);
  const jsonBuffer = buffer.slice(20, 20 + chunkLength);
  const json = JSON.parse(jsonBuffer.toString('utf-8'));
  const animations = json.animations || [];
  console.log("Animations:", animations.map(a => a.name));
} catch (e) {
  console.error(e);
}
