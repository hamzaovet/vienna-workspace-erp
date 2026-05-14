const crypto = require('crypto');
function generateKey() {
  const bytes = crypto.randomBytes(6);
  const hex = bytes.toString('hex').toUpperCase();
  return `NX-${hex.slice(0, 4)}-${hex.slice(4, 8)}-${hex.slice(8, 12)}`;
}

const keys = [];
for (let i = 0; i < 50; i++) {
  keys.push(generateKey());
}
console.log(JSON.stringify(keys, null, 2));
