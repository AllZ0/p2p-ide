# P2P-IDE: Decentralized Collaborative Workspace 🚀

![React](https://img.shields.io/badge/React-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)
![WebRTC](https://img.shields.io/badge/WebRTC-333333?style=for-the-badge&logo=webrtc&logoColor=white)
![WebAssembly](https://img.shields.io/badge/WebAssembly-654FF0?style=for-the-badge&logo=webassembly&logoColor=white)
![NodeJS](https://img.shields.io/badge/Node.js-43853D?style=for-the-badge&logo=node.js&logoColor=white)

**[🔴 Live Demo (Click Here) -> Insert your Vercel/Netlify link here]**

P2P-IDE is a fully decentralized, serverless collaborative coding environment running entirely in the web browser. It uses WebRTC for zero-latency code synchronization and WebAssembly to execute Node.js backend environments locally on the user's edge device. 

*(Note: Replace the image link below with a GIF of your project working)*
![P2P-IDE Demo](https://via.placeholder.com/800x400.png?text=Insert+Demo+GIF+Here)

---

## ✨ Key Features
* **Zero-Latency Collaboration:** Direct laptop-to-laptop code syncing using WebRTC data channels, eliminating central server bottlenecks.
* **Edge Computing Engine:** Boots a micro-operating system inside the browser using the WebContainer API and WebAssembly.
* **Serverless Architecture:** 100% decentralized data flow. The signaling server is only used for the initial peer handshake, resulting in zero cloud hosting costs.
* **Professional Workspace:** Integrated Monaco Editor (VS Code engine) and Xterm.js for a native terminal experience.

---

## 🏗️ System Architecture

*(Note: Add the image of your Black Book architecture diagram to your repository folder and link it here)*
![Architecture Diagram](./architecture-diagram.png)

---

## 🛠️ Tech Stack
* **Frontend:** React.js, HTML5, CSS3
* **Editor & Terminal:** @monaco-editor/react, Xterm.js
* **Networking:** WebRTC, PeerJS (for initial signaling)
* **Execution Environment:** WebContainer API (via WebAssembly)
* **Build Tool:** Vite (configured with COOP/COEP headers for browser security isolation)

---

## 🚀 How to Run Locally

If you want to test the peer-to-peer capabilities on your own machine, follow these steps:

**1. Clone the repository**
```bash
git clone [https://github.com/yourusername/p2p-ide.git](https://github.com/yourusername/p2p-ide.git)
cd p2p-ide