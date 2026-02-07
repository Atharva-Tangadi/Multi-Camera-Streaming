import React, { useEffect, useState } from "react";
import CameraMode from "./components/CameraMode";
import ViewerMode from "./components/ViewerMode";
import socket from "./services/signaling";
import "./App.css";

export default function App() {
  const [mode, setMode] = useState("viewer");

  useEffect(() => {
    const logHandler = ({ message, data }) => {
      if (data !== undefined) {
        console.log(`[SERVER] ${message}`, data);
      } else {
        console.log(`[SERVER] ${message}`);
      }
    };
    socket.on("server-log", logHandler);
    return () => {
      socket.off("server-log", logHandler);
    };
  }, []);

  return (
    <div className="main-container">
      <header>
        <h1>Alfred Camera Clone</h1>
        <div className="mode-toggle">
          <button className={mode === "camera" ? "active" : ""} onClick={() => setMode("camera")}>Camera Mode</button>
          <button className={mode === "viewer" ? "active" : ""} onClick={() => setMode("viewer")}>Viewer Mode</button>
        </div>
      </header>
      <main>
        {mode === "camera" ? <CameraMode /> : <ViewerMode />}
      </main>
    </div>
  );
}
