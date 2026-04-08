import { Peer } from 'peerjs';
import React, { useState, useEffect, useRef } from 'react';
import Editor from '@monaco-editor/react';
import { Terminal } from '@xterm/xterm';
import { FitAddon } from '@xterm/addon-fit';
import { WebContainer } from '@webcontainer/api';
import { files } from './files';
import '@xterm/xterm/css/xterm.css';

function App() {
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [isSigningUp, setIsSigningUp] = useState(false); 
  const [username, setUsername] = useState('');

  if (!isLoggedIn) {
    return (
      <div style={styles.loginContainer}>
        <div style={styles.loginBox}>
          <h1 style={styles.title}>P2P<span style={{color: '#61dafb'}}>-IDE</span></h1>
          
          <h2 style={{fontSize: '1.2rem', marginBottom: '20px'}}>
            {isSigningUp ? 'Create Developer Account' : 'Initialize Session'}
          </h2>

          <div style={styles.inputGroup}>
            <label style={styles.label}>Developer Handle</label>
            <input 
              type="text" 
              placeholder="e.g. user123" 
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
            <label style={styles.label}>Access Key (Password)</label>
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
            <span 
              style={styles.link} 
              onClick={() => setIsSigningUp(!isSigningUp)} 
            >
              {isSigningUp ? "Log in" : "Sign up"}
            </span>
          </p>
        </div>
      </div>
    );
  }

  return <IDEWorkspace username={username} onLogout={() => setIsLoggedIn(false)} />;
}

function IDEWorkspace({ username, onLogout }) {
  const terminalRef = useRef(null);
  const webcontainerInstance = useRef(null);
  
  const peerInstance = useRef(null);
  const termInstance = useRef(null);
  const connectionInstance = useRef(null);

  const [isBooting, setIsBooting] = useState(true);
  const [peerId, setPeerId] = useState(null);
  const [remotePeerIdValue, setRemotePeerIdValue] = useState('');
  const [isConnectedToPeer, setIsConnectedToPeer] = useState(false);
  const [code, setCode] = useState(files['index.js'].file.contents);

  useEffect(() => {
    const term = new Terminal({ 
      cursorBlink: true, 
      theme: { background: '#0d1117', foreground: '#c9d1d9' },
      fontFamily: 'Consolas, "Courier New", monospace',
      fontSize: 14
    });
    const fitAddon = new FitAddon();
    term.loadAddon(fitAddon);
    term.open(terminalRef.current);
    fitAddon.fit();
    termInstance.current = term; 

    // === 📍 MAP 1: WEBRTC PEER INITIALIZATION (THE WALKIE-TALKIE) ===
    const peer = new Peer(username, {
      host: '192.168.0.126', 
      port: 9000,
      path: '/myapp'
    });
    peerInstance.current = peer;

    peer.on('open', (id) => {
      setPeerId(id);
      term.writeln(`\x1b[1;34m[P2P]\x1b[0m Connected to Discovery Server. ID: ${id}`);
    });

    peer.on('connection', (conn) => {
      connectionInstance.current = conn;
      
      conn.on('open', () => {
        setIsConnectedToPeer(true);
        term.writeln(`\x1b[1;35m[P2P]\x1b[0m 🤝 ${conn.peer} connected to you!`);
        conn.send(`Hello! You are now connected to ${username}'s IDE.`); 
      });

      // === 📍 MAP 2: RECEIVING SYNCED CODE FROM FRIEND ===
      conn.on('data', (data) => {
        try {
          const parsedData = JSON.parse(data);
          if (parsedData.type === 'code-sync') {
            setCode(parsedData.payload); 
          }
        } catch (e) {
          term.writeln(`\x1b[1;33m[Message]\x1b[0m ${data}`);
        }
      });
    });

    peer.on('error', (err) => {
      term.writeln(`\x1b[1;31m[Error]\x1b[0m P2P Connection Failed: ${err.type}`);
    });

    // === 📍 MAP 3: WEBCONTAINER BOOT SEQUENCE (THE FAKE OS) ===
    async function boot() {
      term.writeln('\x1b[1;36m[System]\x1b[0m Booting WebContainer Edge Environment...');
      webcontainerInstance.current = await WebContainer.boot();
      await webcontainerInstance.current.mount(files);
      
      term.writeln('\x1b[1;32m[Success]\x1b[0m Virtual File System Mounted.');
      term.writeln(`Welcome, ${username || 'Developer'}. Type "npm start" to run your code.\r\n`);
      setIsBooting(false);

      const shellProcess = await webcontainerInstance.current.spawn('jsh');
      shellProcess.output.pipeTo(new WritableStream({
        write(data) { term.write(data); }
      }));

      const input = shellProcess.input.getWriter();
      term.onData((data) => { input.write(data); });
    }
    
    boot();

    return () => {
      peer.destroy();
      term.dispose();
    };
  }, [username]);

  // ===  MAP 4: CONNECTING TO A SPECIFIC ID ===
  const connectToPeer = () => {
    if (!remotePeerIdValue || !peerInstance.current) return;
    
    termInstance.current.writeln(`\x1b[1;36m[System]\x1b[0m Calling ${remotePeerIdValue}...`);
    
    const conn = peerInstance.current.connect(remotePeerIdValue);
    connectionInstance.current = conn;

    conn.on('open', () => {
      setIsConnectedToPeer(true);
      termInstance.current.writeln(`\x1b[1;35m[P2P]\x1b[0m 🤝 Successfully connected to ${remotePeerIdValue}!`);
      conn.send(`Hello! ${username} has joined your session.`);
    });

    conn.on('data', (data) => {
      try {
        const parsedData = JSON.parse(data);
        if (parsedData.type === 'code-sync') {
          setCode(parsedData.payload); 
        }
      } catch (e) {
        termInstance.current.writeln(`\x1b[1;33m[Message]\x1b[0m ${data}`);
      }
    });
  };

  // ===  MAP 5: BROADCASTING KEYSTROKES (CODE SYNC) ===
  const handleEditorChange = (newCode) => {
    setCode(newCode); 
    if (connectionInstance.current && isConnectedToPeer) {
      connectionInstance.current.send(JSON.stringify({ type: 'code-sync', payload: newCode }));
    }
  };

  return (
    <div style={{ height: '100vh', display: 'flex', flexDirection: 'column', background: '#0d1117', color: '#c9d1d9', fontFamily: 'sans-serif' }}>
      <header style={{ padding: '12px 24px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#161b22', borderBottom: '1px solid #30363d' }}>
        <div style={{ fontSize: '1.2rem', fontWeight: 'bold' }}>P2P<span style={{color: '#61dafb'}}>-IDE</span></div>
        
        <div style={{ display: 'flex', alignItems: 'center', gap: '15px', background: '#0d1117', padding: '5px 15px', borderRadius: '6px', border: '1px solid #30363d' }}>
          <span style={{ fontSize: '0.85rem', color: '#8b949e' }}>My ID: {peerId || 'Loading...'}</span>
          <div style={{ borderLeft: '1px solid #30363d', height: '20px' }}></div>
          <input 
            type="text" 
            placeholder="Paste Friend's ID..." 
            value={remotePeerIdValue}
            onChange={(e) => setRemotePeerIdValue(e.target.value)}
            style={{ background: 'transparent', border: 'none', color: 'white', outline: 'none', fontSize: '0.85rem', width: '150px' }}
            disabled={isConnectedToPeer}
          />
          <button 
            onClick={connectToPeer}
            style={{ background: isConnectedToPeer ? '#238636' : '#1f6feb', color: 'white', border: 'none', padding: '4px 12px', borderRadius: '4px', cursor: 'pointer', fontSize: '0.85rem', fontWeight: 'bold' }}
            disabled={isConnectedToPeer}
          >
            {isConnectedToPeer ? 'Connected ' : 'Connect'}
          </button>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '20px' }}>
          <span style={{ fontSize: '0.9rem', color: isBooting ? '#d29922' : '#238636' }}>
            {isBooting ? '🟡 Booting Environment...' : '🟢 Environment Online'}
          </span>
          <button onClick={onLogout} style={styles.logoutBtn}>Disconnect</button>
        </div>
      </header>
      
      <div style={{ flex: 1, display: 'flex' }}>
        <div style={{ flex: 1, borderRight: '1px solid #30363d' }}>
          <Editor 
            height="100%" 
            defaultLanguage="javascript" 
            theme="vs-dark" 
            value={code} 
            onChange={handleEditorChange} 
          />
        </div>
        <div ref={terminalRef} style={{ flex: 1, padding: '10px', background: '#0d1117' }}></div>
      </div>
    </div>
  );
}

const styles = {
  loginContainer: {
    height: '100vh', display: 'flex', justifyContent: 'center', alignItems: 'center', 
    background: 'radial-gradient(circle at center, #1a1a2e 0%, #0f0f1a 100%)', color: 'white', fontFamily: 'sans-serif'
  },
  loginBox: {
    background: 'rgba(255, 255, 255, 0.05)', padding: '40px', borderRadius: '12px', 
    boxShadow: '0 8px 32px 0 rgba(0, 0, 0, 0.37)', backdropFilter: 'blur(10px)', 
    border: '1px solid rgba(255, 255, 255, 0.1)', width: '350px', textAlign: 'center'
  },
  title: { margin: '0 0 5px 0', fontSize: '2.5rem' },
  subtitle: { margin: '0 0 30px 0', fontSize: '0.9rem', color: '#8b949e' },
  inputGroup: { textAlign: 'left', marginBottom: '20px' },
  label: { display: 'block', marginBottom: '8px', fontSize: '0.85rem', color: '#c9d1d9' },
  input: {
    width: '100%', padding: '12px', borderRadius: '6px', border: '1px solid #30363d', 
    background: '#0d1117', color: 'white', fontSize: '1rem', boxSizing: 'border-box', outline: 'none'
  },
  button: {
    width: '100%', padding: '12px', borderRadius: '6px', border: 'none', 
    background: '#238636', color: 'white', fontSize: '1rem', fontWeight: 'bold', 
    cursor: 'pointer', marginTop: '10px', transition: 'background 0.2s'
  },
  footerText: { marginTop: '20px', fontSize: '0.85rem', color: '#8b949e' },
  link: { color: '#61dafb', cursor: 'pointer', textDecoration: 'underline' },
  logoutBtn: {
    padding: '6px 12px', borderRadius: '4px', border: '1px solid #f85149', 
    background: 'transparent', color: '#f85149', cursor: 'pointer', fontSize: '0.85rem'
  }
};

export default App;