import { Peer } from 'peerjs';
import React, { useState, useEffect, useRef } from 'react';
import Editor from '@monaco-editor/react';
import { Terminal } from '@xterm/xterm';
import { FitAddon } from '@xterm/addon-fit';
import { WebContainer } from '@webcontainer/api';
import { files as initialFiles } from './files'; 
import '@xterm/xterm/css/xterm.css';

function App() {
  // NEW: State to control the landing page
  const [showLanding, setShowLanding] = useState(true); 
  
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [isSigningUp, setIsSigningUp] = useState(false);
  const [username, setUsername] = useState(''); 

  // --- THE NEW LANDING PAGE ---
  if (showLanding) {
    return (
      <div style={styles.landingContainer}>
        <header style={styles.landingHeader}>
          <div style={styles.logo}>P2P<span style={{color: '#61dafb', fontWeight: '400'}}>-IDE</span></div>
          <button style={styles.navButton} onClick={() => setShowLanding(false)}>Sign In</button>
        </header>
        
        <main style={styles.heroSection}>
          <div style={styles.badge}>v1.0 Edge Environment</div>
          <h1 style={styles.heroTitle}>Collaborative Edge Computing.</h1>
          <p style={styles.heroSubtitle}>
            A decentralized, real-time code execution environment running natively in your browser. No servers required. Build, sync, and execute together.
          </p>
          <div style={{ display: 'flex', gap: '15px', justifyContent: 'center' }}>
            <button 
              style={styles.heroButtonPrimary} 
              onClick={() => setShowLanding(false)}
            >
              Launch Workspace
            </button>
          </div>
        </main>
      </div>
    );
  }

  // --- THE LOGIN SCREEN ---
  if (!isLoggedIn) {
    return (
      <div style={styles.loginContainer}>
        <div style={styles.loginBox}>
          <div style={{...styles.logo, marginBottom: '30px', textAlign: 'center'}}>P2P<span style={{color: '#61dafb', fontWeight: '400'}}>-IDE</span></div>
          
          <h2 style={styles.loginHeader}>
            {isSigningUp ? 'Create Developer Account' : 'Initialize Session'}
          </h2>

          <div style={styles.inputGroup}>
            <label style={styles.label}>Developer Handle</label>
            <input 
              type="text" 
              placeholder="e.g. user123_dev" 
              style={styles.input}
              value={username}
              onChange={(e) => setUsername(e.target.value)}
            />
          </div>

          {isSigningUp && (
            <div style={styles.inputGroup}>
              <label style={styles.label}>Email Address</label>
              <input type="email" placeholder="dev@example.com" style={styles.input} />
            </div>
          )}

          <div style={styles.inputGroup}>
            <label style={styles.label}>Access Key</label>
            <input type="password" placeholder="••••••••" style={styles.input} />
          </div>

          <button 
            style={styles.button} 
            onMouseOver={(e) => e.target.style.background = '#2ea44f'} 
            onMouseOut={(e) => e.target.style.background = '#238636'}  
            onClick={() => setIsLoggedIn(true)}
          >
            {isSigningUp ? 'Create Account' : 'Initialize Session'}
          </button>
          
          <p style={styles.footerText}>
            {isSigningUp ? "Already have an account? " : "Don't have an account? "}
            <span style={styles.link} onClick={() => setIsSigningUp(!isSigningUp)}>
              {isSigningUp ? "Log in" : "Sign up"}
            </span>
          </p>
        </div>
      </div>
    );
  }

  // --- THE ACTUAL IDE ---
  return <IDEWorkspace username={username} onLogout={() => setIsLoggedIn(false)} />;
}
function IDEWorkspace({ username, onLogout }) {
  const [files, setFiles] = useState({
    "index.js": { name: "index.js", language: "javascript", value: "console.log('Running node...');\n// Try changing the background color in style.css\n// or adding HTML tags in index.html!" },
    "style.css": { name: "style.css", language: "css", value: "body {\n  background: #1e1e2e;\n  color: white;\n  font-family: sans-serif;\n  display: flex;\n  justify-content: center;\n  align-items: center;\n  height: 100vh;\n  margin: 0;\n}" },
    "index.html": { name: "index.html", language: "html", value: "<h1>🚀 P2P-IDE Live Preview</h1>\n<p>Collaborative coding activated.</p>" }
  });
  const [activeFile, setActiveFile] = useState("index.html");

  const terminalRef = useRef(null);
  const webcontainerInstance = useRef(null);
  const peerInstance = useRef(null);
  const termInstance = useRef(null);
  const connectionInstance = useRef(null);

  const [isBooting, setIsBooting] = useState(true);
  const [peerId, setPeerId] = useState(null);
  const [remotePeerIdValue, setRemotePeerIdValue] = useState('');
  const [isConnectedToPeer, setIsConnectedToPeer] = useState(false);

  useEffect(() => {
    const term = new Terminal({ 
      cursorBlink: true, 
      theme: { background: '#0d1117', foreground: '#c9d1d9', cursor: '#61dafb' },
      fontFamily: 'Consolas, "Courier New", monospace',
      fontSize: 13
    });
    const fitAddon = new FitAddon();
    term.loadAddon(fitAddon);
    term.open(terminalRef.current);
    fitAddon.fit();
    termInstance.current = term; 

    const peer = new Peer(username);
    peerInstance.current = peer;

    peer.on('open', (id) => {
      setPeerId(id);
      term.writeln(`\x1b[1;34m[P2P]\x1b[0m Connected to Discovery Server. ID: ${id}`);
    });

    peer.on('connection', (conn) => {
      connectionInstance.current = conn;
      
      conn.on('open', () => {
        setIsConnectedToPeer(true);
        term.writeln(`\x1b[1;35m[P2P]\x1b[0m ${conn.peer} connected to your workspace.`);
        conn.send(`[System] Connected to ${username}'s IDE.`); 
      });

      conn.on('data', (data) => {
        try {
          const parsedData = JSON.parse(data);
          if (parsedData.type === 'file-update') {
            setFiles(prevFiles => ({
              ...prevFiles,
              [parsedData.fileName]: {
                ...prevFiles[parsedData.fileName],
                value: parsedData.content
              }
            }));
          } else if (parsedData.type === 'new-file') {
            setFiles(prevFiles => ({
              ...prevFiles,
              [parsedData.fileName]: {
                name: parsedData.fileName,
                language: parsedData.language,
                value: ""
              }
            }));
          }
        } catch (e) {
          if (termInstance.current) {
            termInstance.current.writeln(`\x1b[1;33m[Message]\x1b[0m ${data}`);
          }
        }
      });
    });

    async function boot() {
      term.writeln('\x1b[1;36m[System]\x1b[0m Booting WebContainer Edge Environment...');
      try {
        webcontainerInstance.current = await WebContainer.boot();
        
        const wcFiles = {};
        for (const [name, data] of Object.entries(files)) {
          wcFiles[name] = { file: { contents: data.value } };
        }
        
        await webcontainerInstance.current.mount(wcFiles);
        
        term.writeln('\x1b[1;32m[Success]\x1b[0m Virtual File System Mounted.');
        term.writeln(`Welcome, ${username || 'Developer'}. Type "node index.js" to execute backend scripts.\r\n`);
        setIsBooting(false);

        const shellProcess = await webcontainerInstance.current.spawn('jsh');
        shellProcess.output.pipeTo(new WritableStream({
          write(data) { term.write(data); }
        }));

        const input = shellProcess.input.getWriter();
        term.onData((data) => { input.write(data); });
      } catch (err) {
        term.writeln(`\x1b[1;31m[Error]\x1b[0m Boot failed: ${err.message}`);
      }
    }
    
    boot();

    return () => {
      peer.destroy();
      term.dispose();
    };
  }, [username]);

  const connectToPeer = () => {
    if (!remotePeerIdValue || !peerInstance.current) return;
    
    termInstance.current.writeln(`\x1b[1;36m[System]\x1b[0m Locating workspace ${remotePeerIdValue}...`);
    
    const conn = peerInstance.current.connect(remotePeerIdValue);
    connectionInstance.current = conn;

    conn.on('open', () => {
      setIsConnectedToPeer(true);
      termInstance.current.writeln(`\x1b[1;35m[P2P]\x1b[0m Successfully connected to ${remotePeerIdValue}.`);
      conn.send(`[System] ${username} has joined your session.`);
    });

    conn.on('data', (data) => {
      try {
        const parsedData = JSON.parse(data);
        if (parsedData.type === 'file-update') {
          setFiles(prevFiles => ({
            ...prevFiles,
            [parsedData.fileName]: {
              ...prevFiles[parsedData.fileName],
              value: parsedData.content
            }
          }));
        } else if (parsedData.type === 'new-file') {
          setFiles(prevFiles => ({
            ...prevFiles,
            [parsedData.fileName]: {
              name: parsedData.fileName,
              language: parsedData.language,
              value: ""
            }
          }));
        }
      } catch (e) {
        if (termInstance.current) {
          termInstance.current.writeln(`\x1b[1;33m[Message]\x1b[0m ${data}`);
        }
      }
    });
  };

  const handleEditorChange = (newValue) => {
    setFiles(prevFiles => ({
      ...prevFiles,
      [activeFile]: { ...prevFiles[activeFile], value: newValue }
    }));

    if (connectionInstance.current && isConnectedToPeer) {
      connectionInstance.current.send(JSON.stringify({
        type: 'file-update',
        fileName: activeFile,
        content: newValue
      }));
    }
  };
  
  useEffect(() => {
    if (isBooting || !webcontainerInstance.current) return;

    const saveToVirtualOS = async () => {
      try {
        for (const [fileName, fileData] of Object.entries(files)) {
          await webcontainerInstance.current.fs.writeFile(`/${fileName}`, fileData.value);
        }
      } catch (error) {
        console.error("Failed to save to VFS:", error);
      }
    };
    saveToVirtualOS();
  }, [files, isBooting]);

  const handleAddFile = () => {
    const fileName = prompt("Enter new file name (e.g., index.html, style.css, script.js):");
    if (!fileName || files[fileName]) return;

    let lang = "plaintext";
    if (fileName.endsWith('.js')) lang = "javascript";
    else if (fileName.endsWith('.css')) lang = "css";
    else if (fileName.endsWith('.html')) lang = "html";
    else if (fileName.endsWith('.json')) lang = "json";

    setFiles(prevFiles => ({
      ...prevFiles,
      [fileName]: { name: fileName, language: lang, value: "" }
    }));
    setActiveFile(fileName);

    if (connectionInstance.current && isConnectedToPeer) {
      connectionInstance.current.send(JSON.stringify({
        type: 'new-file',
        fileName: fileName,
        language: lang
      }));
    }
  };

  const handleDownloadFile = () => {
    const fileData = files[activeFile].value;
    const blob = new Blob([fileData], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = activeFile;
    a.click();
    URL.revokeObjectURL(url);
  };

  const getFileBadgeCode = (fileName) => {
    if (fileName.endsWith('.js')) return { text: 'JS', color: '#f1e05a' };
    if (fileName.endsWith('.css')) return { text: '#', color: '#563d7c' };
    if (fileName.endsWith('.html')) return { text: '<>', color: '#e34c26' };
    if (fileName.endsWith('.json')) return { text: '{}', color: '#cb3837' };
    return { text: '≡', color: '#8b949e' };
  };

  // === LIVE PREVIEW GENERATOR ===
  const getPreviewHtml = () => {
    const htmlContent = files['index.html'] ? files['index.html'].value : '<div style="color: #8b949e; font-family: sans-serif; padding: 20px;">Create an <b>index.html</b> file to see the live preview!</div>';
    const cssContent = files['style.css'] ? `<style>${files['style.css'].value}</style>` : '';
    const jsContent = files['index.js'] ? `<script>${files['index.js'].value}</script>` : '';

    return `${htmlContent}\n${cssContent}\n${jsContent}`;
  };

  return (
    <div style={{ height: '100vh', display: 'flex', flexDirection: 'column', background: '#0d1117', color: '#c9d1d9', fontFamily: 'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif' }}>
      
      {/* HEADER */}
      <header style={{ padding: '10px 20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#010409', borderBottom: '1px solid #30363d' }}>
        <div style={{ fontSize: '1.1rem', fontWeight: '600', letterSpacing: '-0.5px' }}>P2P<span style={{color: '#61dafb', fontWeight: '400'}}>-IDE</span></div>
        
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', background: '#0d1117', padding: '4px 12px', borderRadius: '4px', border: '1px solid #30363d' }}>
          <span style={{ fontSize: '0.8rem', color: '#8b949e', userSelect: 'all' }}>ID: {peerId || '...'}</span>
          <div style={{ borderLeft: '1px solid #30363d', height: '16px' }}></div>
          <input 
            type="text" 
            placeholder="Remote ID" 
            value={remotePeerIdValue}
            onChange={(e) => setRemotePeerIdValue(e.target.value)}
            style={{ background: 'transparent', border: 'none', color: '#c9d1d9', outline: 'none', fontSize: '0.8rem', width: '130px' }}
            disabled={isConnectedToPeer}
          />
          <button 
            onClick={connectToPeer}
            style={{ background: isConnectedToPeer ? 'transparent' : '#238636', color: isConnectedToPeer ? '#3fb950' : '#ffffff', border: 'none', padding: '4px 12px', borderRadius: '4px', cursor: isConnectedToPeer ? 'default' : 'pointer', fontSize: '0.8rem', fontWeight: '600' }}
            disabled={isConnectedToPeer}
          >
            {isConnectedToPeer ? 'Connected' : 'Connect'}
          </button>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <div style={{ width: '8px', height: '8px', borderRadius: '50%', background: isBooting ? '#d29922' : '#3fb950' }}></div>
            <span style={{ fontSize: '0.8rem', color: '#8b949e' }}>
              {isBooting ? 'Booting OS' : 'Environment Ready'}
            </span>
          </div>
          <button onClick={onLogout} style={{ background: 'transparent', color: '#f85149', border: 'none', cursor: 'pointer', fontSize: '0.8rem', fontWeight: '500' }}>Leave</button>
        </div>
      </header>
      
      {/* MAIN CONTENT */}
      <div style={{ flex: 1, display: 'flex', overflow: 'hidden' }}>
        
        {/* SIDEBAR */}
        <div style={{ width: '220px', background: '#010409', borderRight: '1px solid #30363d', display: 'flex', flexDirection: 'column' }}>
          
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 16px' }}>
            <div style={{ fontSize: '0.75rem', color: '#8b949e', textTransform: 'uppercase', fontWeight: '600', letterSpacing: '0.5px' }}>
              Explorer
            </div>
            <button 
              onClick={handleAddFile}
              style={{ background: 'transparent', border: 'none', color: '#8b949e', cursor: 'pointer', fontSize: '1rem', lineHeight: '1' }}
              title="New File"
            >
              +
            </button>
          </div>
          
          <div style={{ flex: 1, overflowY: 'auto' }}>
            {Object.keys(files).map((fileName) => {
              const badge = getFileBadgeCode(fileName);
              const isActive = activeFile === fileName;
              return (
                <div 
                  key={fileName}
                  onClick={() => setActiveFile(fileName)}
                  style={{
                    padding: '6px 16px',
                    cursor: 'pointer',
                    background: isActive ? '#161b22' : 'transparent',
                    color: isActive ? '#c9d1d9' : '#8b949e',
                    borderLeft: isActive ? '2px solid #61dafb' : '2px solid transparent',
                    fontSize: '0.85rem',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '10px',
                    transition: 'background 0.1s ease'
                  }}
                >
                  <span style={{ color: badge.color, fontSize: '0.75rem', width: '14px', textAlign: 'center', fontWeight: 'bold' }}>{badge.text}</span>
                  {fileName}
                </div>
              );
            })}
          </div>

          <div style={{ padding: '12px 16px', borderTop: '1px solid #30363d' }}>
            <button 
              onClick={handleDownloadFile}
              style={{ width: '100%', padding: '6px 0', background: '#21262d', color: '#c9d1d9', border: '1px solid #363b42', borderRadius: '4px', cursor: 'pointer', fontSize: '0.8rem', fontWeight: '500', transition: 'border 0.2s' }}
            >
              Export {activeFile}
            </button>
          </div>

        </div>

        {/* CENTER PANE: EDITOR & TERMINAL */}
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', background: '#0d1117', borderRight: '1px solid #30363d' }}>
          
          {/* EDITOR TABS */}
          <div style={{ display: 'flex', background: '#010409', borderBottom: '1px solid #30363d' }}>
            <div style={{ padding: '8px 16px', background: '#0d1117', borderTop: '1px solid #61dafb', color: '#c9d1d9', fontSize: '0.85rem', borderRight: '1px solid #30363d' }}>
               {activeFile}
            </div>
          </div>

          <div style={{ flex: 1, paddingTop: '10px' }}>
            <Editor
              height="100%"
              language={files[activeFile].language} 
              value={files[activeFile].value} 
              theme="vs-dark"
              onChange={handleEditorChange}
              options={{ 
                minimap: { enabled: false },
                fontSize: 14,
                fontFamily: 'Consolas, "Courier New", monospace',
                padding: { top: 10 }
              }} 
            />
          </div>

          {/* TERMINAL HEADER */}
          <div style={{ borderTop: '1px solid #30363d', background: '#010409', padding: '6px 16px', fontSize: '0.75rem', color: '#8b949e', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
            Terminal
          </div>
          
          <div 
            ref={terminalRef} 
            style={{ 
              height: '220px', 
              padding: '10px 16px', 
              background: '#0d1117' 
            }} 
          />
        </div>

        {/* RIGHT PANE: LIVE PREVIEW */}
        <div style={{ width: '35%', display: 'flex', flexDirection: 'column', background: '#ffffff' }}>
          <div style={{ background: '#010409', borderBottom: '1px solid #30363d', padding: '8px 16px', fontSize: '0.75rem', color: '#8b949e', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
            Live Preview
          </div>
          <div style={{ flex: 1, background: '#ffffff' }}>
            <iframe 
              srcDoc={getPreviewHtml()} 
              style={{ width: '100%', height: '100%', border: 'none' }} 
              title="Live Web Preview" 
            />
          </div>
        </div>

      </div>
    </div>
  );
}

const styles = {
  // --- NEW LANDING PAGE STYLES ---
  landingContainer: {
    height: '100vh', display: 'flex', flexDirection: 'column', 
    background: 'radial-gradient(ellipse at top, #0d1117, #010409 80%)', 
    color: '#c9d1d9', fontFamily: 'Inter, -apple-system, sans-serif'
  },
  landingHeader: {
    padding: '20px 40px', display: 'flex', justifyContent: 'space-between', alignItems: 'center'
  },
  navButton: {
    background: 'transparent', color: '#c9d1d9', border: '1px solid #30363d', 
    padding: '8px 16px', borderRadius: '6px', cursor: 'pointer', fontSize: '0.9rem', fontWeight: '500'
  },
  heroSection: {
    flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', 
    alignItems: 'center', textAlign: 'center', padding: '0 20px', marginTop: '-50px'
  },
  badge: {
    background: 'rgba(97, 218, 251, 0.1)', color: '#61dafb', padding: '6px 12px', 
    borderRadius: '20px', fontSize: '0.8rem', fontWeight: '600', marginBottom: '24px',
    border: '1px solid rgba(97, 218, 251, 0.2)'
  },
  heroTitle: {
    fontSize: '4.5rem', fontWeight: '800', marginBottom: '20px', margin: '0',
    background: '-webkit-linear-gradient(45deg, #ffffff, #8b949e)', 
    WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', letterSpacing: '-1.5px'
  },
  heroSubtitle: {
    fontSize: '1.25rem', color: '#8b949e', maxWidth: '650px', marginBottom: '40px', 
    lineHeight: '1.6', fontWeight: '400'
  },
  heroButtonPrimary: {
    padding: '14px 28px', fontSize: '1rem', fontWeight: '600', background: '#238636', 
    color: 'white', border: 'none', borderRadius: '6px', cursor: 'pointer', 
    boxShadow: '0 4px 14px rgba(35, 134, 54, 0.4)'
  },
  heroButtonSecondary: {
    padding: '14px 28px', fontSize: '1rem', fontWeight: '600', background: '#21262d', 
    color: '#c9d1d9', border: '1px solid #30363d', borderRadius: '6px', cursor: 'pointer'
  },

  // --- EXISTING LOGIN STYLES ---
  loginContainer: {
    height: '100vh', display: 'flex', justifyContent: 'center', alignItems: 'center', 
    background: '#010409', color: '#c9d1d9', fontFamily: 'Inter, -apple-system, sans-serif'
  },
  loginBox: {
    background: '#0d1117', padding: '40px', borderRadius: '8px', 
    border: '1px solid #30363d', width: '320px',
    boxShadow: '0 16px 32px rgba(0,0,0,0.4)'
  },
  logo: { fontSize: '1.8rem', fontWeight: '600', letterSpacing: '-1px' },
  loginHeader: { fontSize: '1rem', marginBottom: '24px', fontWeight: '500', color: '#c9d1d9', textAlign: 'center' },
  inputGroup: { textAlign: 'left', marginBottom: '16px' },
  label: { display: 'block', marginBottom: '6px', fontSize: '0.8rem', color: '#8b949e', fontWeight: '500' },
  input: {
    width: '100%', padding: '10px', borderRadius: '6px', border: '1px solid #30363d', 
    background: '#010409', color: '#c9d1d9', fontSize: '0.9rem', boxSizing: 'border-box', outline: 'none'
  },
  button: {
    width: '100%', padding: '10px', borderRadius: '6px', border: 'none', 
    background: '#238636', color: '#ffffff', fontSize: '0.9rem', fontWeight: '600', 
    cursor: 'pointer', marginTop: '8px'
  },
  footerText: { marginTop: '24px', fontSize: '0.8rem', color: '#8b949e', textAlign: 'center' },
  link: { color: '#58a6ff', cursor: 'pointer', textDecoration: 'none' }
};

export default App;