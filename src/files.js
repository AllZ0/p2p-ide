export const files = {
  'index.js': {
    file: {
      contents: `
console.log("Hello from P2P-IDE!");
console.log("This is running locally in your browser.");
      `,
    },
  },
  'package.json': {
    file: {
      contents: `
{
  "name": "virtual-project",
  "type": "module",
  "dependencies": {},
  "scripts": {
    "start": "node index.js"
  }
}
      `,
    },
  },
};