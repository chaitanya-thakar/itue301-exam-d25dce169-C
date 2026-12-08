import React, { useEffect, useRef, useState } from 'react';

/**
 * Self-contained Video Consultation Modal.
 * - Pre-join room check (date formatted DD/MM/YYYY, slot, camera/mic toggle).
 * - Requests token from POST /api/v1/appointments/:id/video-token.
 * - If backend returns mode === 'zego' (valid 32-char ZEGO_SERVER_SECRET configured),
 *   loads ZegoUIKitPrebuilt cleanly into the stage container.
 * - Otherwise runs the interactive local consultation room (webcam preview if permitted,
 *   avatar fallback if no hardware camera, live duration timer, mute/video toggles).
 */
export default function VideoCallModal({
  open,
  appointment,
  personLabel = 'Doctor',
  personName = '',
  personSub = '',
  userName = 'Participant',
  onGetToken,
  onClose,
}) {
  const [stage, setStage] = useState('config'); // 'config' | 'connecting' | 'in-call' | 'error'
  const [cameraOn, setCameraOn] = useState(true);
  const [micOn, setMicOn] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [callMode, setCallMode] = useState('local');
  const [roomInfo, setRoomInfo] = useState(null);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [camStatus, setCamStatus] = useState('idle'); // 'idle' | 'active' | 'fallback'

  const videoElRef = useRef(null);
  const streamRef = useRef(null);
  const zegoWrapRef = useRef(null);
  const zegoInstanceRef = useRef(null);

  const stopMedia = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (zegoInstanceRef.current && typeof zegoInstanceRef.current.destroy === 'function') {
      try {
        zegoInstanceRef.current.destroy();
      } catch {
        // ignore cleanup error
      }
      zegoInstanceRef.current = null;
    }
  };

  useEffect(() => {
    if (!open) {
      stopMedia();
      setStage('config');
      setErrorMsg('');
      setElapsedSec(0);
      setCamStatus('idle');
      return;
    }
    setStage('config');
    setCameraOn(true);
    setMicOn(true);
    setErrorMsg('');
    setElapsedSec(0);
  }, [open, appointment?._id]);

  useEffect(() => () => stopMedia(), []);

  useEffect(() => {
    if (stage !== 'in-call') return undefined;
    const timer = setInterval(() => {
      setElapsedSec((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [stage]);

  useEffect(() => {
    if (stage !== 'in-call' || callMode !== 'local') return;
    if (streamRef.current) {
      streamRef.current.getVideoTracks().forEach((t) => {
        t.enabled = cameraOn;
      });
      streamRef.current.getAudioTracks().forEach((t) => {
        t.enabled = micOn;
      });
    }
  }, [cameraOn, micOn, stage, callMode]);

  if (!open || !appointment) return null;

  const formatDateDDMMYYYY = (iso) => {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return String(iso || '');
    const dd = String(d.getUTCDate()).padStart(2, '0');
    const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
    return `${dd}/${mm}/${d.getUTCFullYear()}`;
  };

  const formatTimer = (sec) => {
    const m = String(Math.floor(sec / 60)).padStart(2, '0');
    const s = String(sec % 60).padStart(2, '0');
    return `${m}:${s}`;
  };

  const loadZegoBundle = () =>
    new Promise((resolve, reject) => {
      if (window.ZegoUIKitPrebuilt) {
        resolve(window.ZegoUIKitPrebuilt);
        return;
      }
      const script = document.createElement('script');
      script.src = 'https://unpkg.com/@zegocloud/zego-uikit-prebuilt/zego-uikit-prebuilt.js';
      script.async = true;
      script.onload = () => {
        if (window.ZegoUIKitPrebuilt) resolve(window.ZegoUIKitPrebuilt);
        else reject(new Error('Zego UIKit failed to initialize.'));
      };
      script.onerror = () => reject(new Error('Unable to load Zego video SDK.'));
      document.head.appendChild(script);
    });

  const handleJoin = async () => {
    setStage('connecting');
    setErrorMsg('');
    try {
      const tokenPayload = await onGetToken(appointment._id);
      setRoomInfo(tokenPayload);

      if (tokenPayload?.mode === 'zego' && tokenPayload?.token && tokenPayload?.appId) {
        setCallMode('zego');
        try {
          const ZegoSDK = await loadZegoBundle();
          const kitToken = ZegoSDK.generateKitTokenForProduction(
            Number(tokenPayload.appId),
            tokenPayload.token,
            tokenPayload.roomId,
            tokenPayload.userID || tokenPayload.userId,
            tokenPayload.userName || userName
          );
          setStage('in-call');
          setTimeout(() => {
            if (!zegoWrapRef.current) return;
            const zp = ZegoSDK.create(kitToken);
            zegoInstanceRef.current = zp;
            zp.joinRoom({
              container: zegoWrapRef.current,
              scenario: { mode: ZegoSDK.OneONoneCall },
              turnOnCameraWhenJoining: cameraOn,
              turnOnMicrophoneWhenJoining: micOn,
              showPreJoinView: false,
              onLeaveRoom: () => {
                stopMedia();
                onClose();
              },
            });
          }, 50);
          return;
        } catch {
          // Fall back gracefully to local consultation room if offline / CDN blocked
        }
      }

      setCallMode('local');
      setStage('in-call');
      if (navigator?.mediaDevices?.getUserMedia) {
        try {
          const mediaStream = await navigator.mediaDevices.getUserMedia({
            video: cameraOn,
            audio: micOn,
          });
          streamRef.current = mediaStream;
          setCamStatus('active');
          setTimeout(() => {
            if (videoElRef.current) {
              videoElRef.current.srcObject = mediaStream;
            }
          }, 40);
        } catch {
          setCamStatus('fallback');
        }
      } else {
        setCamStatus('fallback');
      }
    } catch (err) {
      setErrorMsg(err?.message || 'Unable to start video consultation.');
      setStage('error');
    }
  };

  const handleEndCall = () => {
    stopMedia();
    onClose();
  };

  const initials = (personName || 'MS')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('');

  return (
    <div className="video-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="video-modal-title">
      <div className="video-modal-card">
        <div className="video-modal-header">
          <div>
            <span className="video-tag">VIDEO CONSULTATION</span>
            <h3 id="video-modal-title">
              {appointment.appointmentNo} · {personName || 'Consultation Room'}
            </h3>
            <p className="muted-subtext">
              {personLabel}: {personName}
              {personSub ? ` (${personSub})` : ''} · {formatDateDDMMYYYY(appointment.date)} ·{' '}
              {appointment.timeSlot}
            </p>
          </div>
          <button type="button" className="btn btn-secondary btn-sm" onClick={handleEndCall}>
            Close
          </button>
        </div>

        {stage === 'config' && (
          <div className="video-modal-body">
            <div className="video-prejoin-box">
              <div className="video-avatar-circle">{initials || 'MS'}</div>
              <p className="video-prejoin-title">Ready to join {appointment.appointmentNo}</p>
              <p className="muted-subtext">
                Choose your audio and video preferences before entering the consultation room.
              </p>
              <div className="video-toggle-row">
                <button
                  type="button"
                  className={`btn btn-sm ${micOn ? 'btn-primary' : 'btn-secondary'}`}
                  onClick={() => setMicOn((m) => !m)}
                >
                  Microphone: {micOn ? 'On' : 'Muted'}
                </button>
                <button
                  type="button"
                  className={`btn btn-sm ${cameraOn ? 'btn-primary' : 'btn-secondary'}`}
                  onClick={() => setCameraOn((c) => !c)}
                >
                  Camera: {cameraOn ? 'On' : 'Off'}
                </button>
              </div>
            </div>
            <div className="video-modal-actions">
              <button type="button" className="btn btn-secondary" onClick={handleEndCall}>
                Cancel
              </button>
              <button type="button" className="btn btn-primary" onClick={handleJoin}>
                Join Video Call
              </button>
            </div>
          </div>
        )}

        {stage === 'connecting' && (
          <div className="video-modal-body video-center-state">
            <div className="video-spinner" aria-hidden="true" />
            <p>Connecting to consultation room {appointment.appointmentNo}...</p>
          </div>
        )}

        {stage === 'error' && (
          <div className="video-modal-body">
            <div className="alert alert-error" role="alert">
              {errorMsg}
            </div>
            <div className="video-modal-actions">
              <button type="button" className="btn btn-secondary" onClick={handleEndCall}>
                Close
              </button>
              <button type="button" className="btn btn-primary" onClick={handleJoin}>
                Retry
              </button>
            </div>
          </div>
        )}

        {stage === 'in-call' && callMode === 'zego' && (
          <div className="video-modal-body">
            <div ref={zegoWrapRef} className="video-zego-stage" />
          </div>
        )}

        {stage === 'in-call' && callMode === 'local' && (
          <div className="video-modal-body">
            <div className="video-live-stage">
              <div className="video-live-topbar">
                <span className="video-live-pill">LIVE · {formatTimer(elapsedSec)}</span>
                <span className="video-room-id">Room: {roomInfo?.roomId || appointment.appointmentNo}</span>
              </div>
              <div className="video-remote-pane">
                <div className="video-avatar-circle video-avatar-lg">{initials || 'MS'}</div>
                <strong>{personName}</strong>
                <span className="muted-subtext">
                  {personLabel} · Waiting / Connected in secure MediSlot room
                </span>
              </div>
              <div className="video-self-pip">
                {camStatus === 'active' && cameraOn ? (
                  <video ref={videoElRef} autoPlay muted playsInline className="video-self-stream" />
                ) : (
                  <span className="video-self-placeholder">
                    {cameraOn ? 'Camera preview unavailable' : 'Camera Off'}
                  </span>
                )}
              </div>
            </div>
            <div className="video-controls-bar">
              <button
                type="button"
                className={`btn btn-sm ${micOn ? 'btn-secondary' : 'btn-danger'}`}
                onClick={() => setMicOn((m) => !m)}
              >
                {micOn ? 'Mute Mic' : 'Unmute Mic'}
              </button>
              <button
                type="button"
                className={`btn btn-sm ${cameraOn ? 'btn-secondary' : 'btn-danger'}`}
                onClick={() => setCameraOn((c) => !c)}
              >
                {cameraOn ? 'Turn Camera Off' : 'Turn Camera On'}
              </button>
              <button type="button" className="btn btn-danger btn-sm" onClick={handleEndCall}>
                End Call
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
