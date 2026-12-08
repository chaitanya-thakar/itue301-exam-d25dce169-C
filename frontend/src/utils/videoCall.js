const ZEGO_SCRIPT_URL =
  'https://unpkg.com/@zegocloud/zego-uikit-prebuilt@2.18.5/zego-uikit-prebuilt.js';

let scriptPromise = null;

export function loadZegoScript() {
  if (window.ZegoUIKitPrebuilt) return Promise.resolve(window.ZegoUIKitPrebuilt);
  if (!scriptPromise) {
    scriptPromise = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = ZEGO_SCRIPT_URL;
      script.async = true;
      script.onload = () => {
        if (window.ZegoUIKitPrebuilt) resolve(window.ZegoUIKitPrebuilt);
        else reject(new Error('The video call library did not load. Please try again.'));
      };
      script.onerror = () => {
        scriptPromise = null;
        reject(
          new Error('Could not load the video call library. Check your connection and try again.')
        );
      };
      document.body.appendChild(script);
    });
  }
  return scriptPromise;
}

export async function joinVideoCall({
  token,
  appId,
  roomId,
  userID,
  userName,
  container,
  micOn = true,
  cameraOn = true,
  onLeave,
}) {
  const ZegoUIKitPrebuilt = await loadZegoScript();
  let kitToken = token;
  const isKitToken = typeof token === 'string' && token.startsWith('04') && token.includes('#');
  if (
    !isKitToken &&
    typeof ZegoUIKitPrebuilt.generateKitTokenForProduction === 'function' &&
    appId
  ) {
    kitToken = ZegoUIKitPrebuilt.generateKitTokenForProduction(
      appId,
      token,
      roomId,
      String(userID),
      userName
    );
  }
  const zp = ZegoUIKitPrebuilt.create(kitToken);
  zp.joinRoom({
    container,
    scenario: { mode: ZegoUIKitPrebuilt.OneONoneCall },
    showPreJoinView: true,
    turnOnMicrophoneWhenJoining: micOn,
    turnOnCameraWhenJoining: cameraOn,
    showScreenSharingButton: false,
    sharedLinks: [],
    onLeaveRoom: () => {
      if (onLeave) onLeave();
    },
  });
  return zp;
}

export function leaveVideoCall(zp, container) {
  try {
    if (zp && typeof zp.leaveRoom === 'function') zp.leaveRoom();
  } catch {
    // Already left
  }
  try {
    if (zp && typeof zp.destroy === 'function') zp.destroy();
  } catch {
    // Already cleaned up
  }
  if (container) container.innerHTML = '';
}
