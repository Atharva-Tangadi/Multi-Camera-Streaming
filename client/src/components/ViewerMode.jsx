import React, { useEffect, useRef, useState } from "react";
import socket from "../services/signaling";
import "./VideoGrid.css";

export default function ViewerMode() {
  const [streams, setStreams] = useState([]);
  const pcs = useRef({});

  useEffect(() => {
    console.log("[ViewerMode] Emitting watcher");
    socket.emit("watcher");

    socket.on("offer", async (id, description) => {
      console.log(`[ViewerMode] Received offer from broadcaster (${id})`, description);
      const pc = new RTCPeerConnection({ iceServers: [{ urls: "stun:stun.l.google.com:19302" }] });
      pcs.current[id] = pc;
      let iceBuffer = [];

      pc.ontrack = (event) => {
        console.log(`[ViewerMode] Received track from broadcaster (${id})`, event.streams[0]);
        setStreams((prev) => {
          if (prev.some(s => s.id === id)) return prev;
          return [...prev, { id, stream: event.streams[0] }];
        });
      };

      pc.onicecandidate = (event) => {
        if (event.candidate) {
          console.log(`[ViewerMode] Sending ICE candidate to broadcaster (${id})`, event.candidate);
          socket.emit("ice-candidate", id, event.candidate);
        }
      };

      // Buffer ICE candidates until remote description is set
      let remoteSet = false;
      pc.setRemoteDescription(description)
        .then(() => {
          remoteSet = true;
          // Add any buffered ICE candidates
          iceBuffer.forEach(candidate => {
            console.log(`[ViewerMode] Adding buffered ICE candidate for broadcaster (${id})`, candidate);
            pc.addIceCandidate(new RTCIceCandidate(candidate)).catch(console.error);
          });
          iceBuffer = [];
          return pc.createAnswer();
        })
        .then(answer => {
          console.log(`[ViewerMode] Created answer for broadcaster (${id})`, answer);
          return pc.setLocalDescription(answer);
        })
        .then(() => {
          console.log(`[ViewerMode] Sending answer to broadcaster (${id})`, pc.localDescription);
          socket.emit("answer", id, pc.localDescription);
        })
        .catch(console.error);

      socket.on("ice-candidate", (id2, candidate) => {
        if (id2 !== id) return;
        if (remoteSet) {
          console.log(`[ViewerMode] Adding ICE candidate from broadcaster (${id})`, candidate);
          pc.addIceCandidate(new RTCIceCandidate(candidate)).catch(console.error);
        } else {
          console.log(`[ViewerMode] Buffering ICE candidate from broadcaster (${id})`, candidate);
          iceBuffer.push(candidate);
        }
      });
    });

    socket.on("disconnectPeer", (id) => {
      console.log(`[ViewerMode] Peer disconnected (${id})`);
      pcs.current[id]?.close();
      setStreams((prev) => prev.filter(s => s.id !== id));
      delete pcs.current[id];
    });

    return () => {
      socket.off("offer");
      socket.off("ice-candidate");
      socket.off("disconnectPeer");
      Object.values(pcs.current).forEach(pc => pc.close());
    };
  }, []);

  return (
    <div className="video-grid-container">
      <div className="video-grid" style={{ gridTemplateColumns: "1fr 1fr", gridTemplateRows: "1fr 1fr" }}>
        {streams.map(({ id, stream }) => (
          <div className="video-frame" key={id}>
            <video
              autoPlay
              playsInline
              controls={false}
              style={{ width: "100%", height: "100%" }}
              ref={el => { if (el) el.srcObject = stream; }}
            />
          </div>
        ))}
      </div>
      <div className="controls">
        <span>{streams.length} stream(s) connected</span>
      </div>
    </div>
  );
} 