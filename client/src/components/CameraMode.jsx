import React, { useRef, useState, useEffect } from "react";
import socket from "../services/signaling";
import "./VideoGrid.css";

export default function CameraMode() {
  const videoRef = useRef();
  const [stream, setStream] = useState(null);
  const peerConnections = useRef({});

  useEffect(() => {
    console.log("[CameraMode] useEffect running");

    function handleWatcher(id) {
      console.log(`[CameraMode] handleWatcher called with id: ${id}, stream:`, stream);
      if (!stream) {
        setTimeout(() => handleWatcher(id), 100);
        return;
      }
      console.log(`[CameraMode] Received watcher (${id}). Creating peer connection.`);
      const pc = new RTCPeerConnection({ iceServers: [{ urls: "stun:stun.l.google.com:19302" }] });
      peerConnections.current[id] = pc;
      stream.getTracks().forEach(track => {
        pc.addTrack(track, stream);
        console.log(`[CameraMode] Added track to peer connection for viewer (${id})`, track);
      });
      pc.onicecandidate = (event) => {
        if (event.candidate) {
          console.log(`[CameraMode] Sending ICE candidate to viewer (${id})`, event.candidate);
          socket.emit("ice-candidate", id, event.candidate);
        }
      };
      pc.createOffer()
        .then(offer => {
          console.log(`[CameraMode] Created offer for viewer (${id})`, offer);
          return pc.setLocalDescription(offer);
        })
        .then(() => {
          console.log(`[CameraMode] Sending offer to viewer (${id})`, pc.localDescription);
          socket.emit("offer", id, pc.localDescription);
        });
    }

    socket.on("watcher", handleWatcher);
    console.log("[CameraMode] watcher handler registered");

    socket.on("answer", (id, description) => {
      console.log(`[CameraMode] Received answer from viewer (${id})`, description);
      peerConnections.current[id]?.setRemoteDescription(description);
    });

    socket.on("ice-candidate", (id, candidate) => {
      console.log(`[CameraMode] Received ICE candidate from viewer (${id})`, candidate);
      peerConnections.current[id]?.addIceCandidate(new RTCIceCandidate(candidate));
    });

    socket.on("disconnectPeer", (id) => {
      console.log(`[CameraMode] Viewer disconnected (${id})`);
      peerConnections.current[id]?.close();
      delete peerConnections.current[id];
    });

    socket.on('broadcaster', () => {
      broadcaster = socket.id;
      socket.broadcast.emit('broadcaster');
    });

    socket.emit("watcher");

    // Listen for 'broadcaster' event and re-emit 'watcher'
    socket.on("broadcaster", () => {
      console.log("[ViewerMode] Received 'broadcaster' event, re-emitting 'watcher'");
      socket.emit("watcher");
    });

    return () => {
      socket.off("watcher", handleWatcher);
      socket.off("answer");
      socket.off("ice-candidate");
      socket.off("disconnectPeer");
      socket.off("broadcaster");
      Object.values(peerConnections.current).forEach(pc => pc.close());
    };
  }, []); // <-- Only run once on mount

  const startCamera = async () => {
    try {
      const mediaStream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
      setStream(mediaStream);
      videoRef.current.srcObject = mediaStream;
      console.log("[CameraMode] Camera started and stream set.");
      socket.emit("broadcaster");
      console.log("[CameraMode] broadcaster event emitted");
    } catch (err) {
      alert('Camera not found or not accessible. Please check your device and permissions.');
    }
  };

  return (
    <div className="video-grid-container">
      <div className="video-frame" style={{ width: "800px", height: "450px" }}>
        <video ref={videoRef} autoPlay playsInline muted style={{ width: "100%", height: "100%" }} />
      </div>
      <div className="controls">
        <button onClick={startCamera}>Start Camera</button>
      </div>
    </div>
  );
} 