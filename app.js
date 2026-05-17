const localAudio =
  document.getElementById("localAudio");

const remoteAudio =
  document.getElementById("remoteAudio");
import { db } from "./firebase.js";

import {
  doc,
  setDoc,
  getDoc,
  collection,
  addDoc,
  onSnapshot
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";


// ======================
// HTML ELEMENTS
// ======================

const createRoomBtn = document.getElementById("createRoomBtn");
const joinRoomBtn = document.getElementById("joinRoomBtn");
const roomIdInput = document.getElementById("roomIdInput");
const currentRoom = document.getElementById("currentRoom");
const copyBtn = document.getElementById("copyBtn");
const muteBtn = document.getElementById("muteBtn");
const endCallBtn = document.getElementById("endCallBtn");
const connectionStatus = document.getElementById("connectionStatus");
const localStatus = document.getElementById("localStatus");
const remoteStatus = document.getElementById("remoteStatus");
const loader = document.getElementById("loader");
const callTimer = document.getElementById("callTimer");


// ======================
// VARIABLES
// ======================

let localStream;
let remoteStream;
let peerConnection;
let roomId;
let isMuted = false;
let timerInterval;
let seconds = 0;


// ======================
// STUN SERVERS
// ======================

const servers = {
  iceServers: [
    {
      urls: [
        "stun:stun1.l.google.com:19302",
        "stun:stun2.l.google.com:19302"
      ]
    }
  ]
};


// ======================
// TOAST FUNCTION
// ======================

function showToast(message){

  const toast = document.getElementById("toast");

  toast.innerText = message;
  toast.style.display = "block";

  setTimeout(()=>{
    toast.style.display = "none";
  },3000);

}


// ======================
// TIMER
// ======================

function startTimer(){

  timerInterval = setInterval(()=>{

    seconds++;

    let mins = Math.floor(seconds / 60);
    let secs = seconds % 60;

    callTimer.innerText =
      `${String(mins).padStart(2,"0")}:${String(secs).padStart(2,"0")}`;

  },1000);

}


// ======================
// GET MICROPHONE ACCESS
// ======================

async function setupLocalMedia(){

  try{

    localStream = await navigator.mediaDevices.getUserMedia({
      audio:true
    });
    localAudio.srcObject = localStream;

    localStatus.innerText = "Microphone Connected";

  }catch(error){

    console.error(error);

    showToast("Microphone permission denied");

  }

}


// ======================
// CREATE PEER CONNECTION
// ======================

function createPeerConnection(){

  peerConnection = new RTCPeerConnection(servers);

  remoteStream = new MediaStream();

  // Add local tracks
  localStream.getTracks().forEach(track=>{
    peerConnection.addTrack(track, localStream);
  });

  // Remote tracks
 peerConnection.ontrack = event => {

  console.log("Remote track received");

  remoteAudio.srcObject = event.streams[0];
remoteAudio.play()
.catch(err => {
  console.log("Audio play error:", err);
});
  remoteStatus.innerText = "Connected";

  connectionStatus.innerText = "Call Connected";

  loader.classList.add("hidden");

  if(seconds === 0){
    startTimer();
  }

  };

 peerConnection.onconnectionstatechange = ()=>{

  console.log(
    "Connection State:",
    peerConnection.connectionState
  );

  connectionStatus.innerText =
    peerConnection.connectionState;

};

 


// ======================
// CREATE ROOM
// ======================

createRoomBtn.onclick = async ()=>{

  loader.classList.remove("hidden");

  await setupLocalMedia();

  createPeerConnection();

  const roomRef = doc(collection(db,"rooms"));

  roomId = roomRef.id;

  currentRoom.innerText = roomId;

  await setDoc(roomRef,{});

  // ICE Candidates
  const callerCandidatesCollection =
    collection(roomRef,"callerCandidates");

  peerConnection.onicecandidate = async event=>{

    if(event.candidate){

      await addDoc(callerCandidatesCollection,
        event.candidate.toJSON());

    }

  };

  // Offer
  const offer = await peerConnection.createOffer();

  await peerConnection.setLocalDescription(offer);

  const roomData = {
    offer:{
      type:offer.type,
      sdp:offer.sdp
    }
  };

  await setDoc(roomRef, {   offer: {     type: offer.type,     sdp: offer.sdp   } }, { merge: true });

  // Listen for Answer
  onSnapshot(roomRef, async snapshot=>{

    const data = snapshot.data();

    if(!peerConnection.currentRemoteDescription &&
      data?.answer){

      const answerDescription =
        new RTCSessionDescription(data.answer);

      await peerConnection.setRemoteDescription(
        answerDescription
      );

    }

  });

  // Listen ICE
  onSnapshot(
    collection(roomRef,"calleeCandidates"),
    snapshot=>{

      snapshot.docChanges().forEach(change=>{

        if(change.type === "added"){

          const candidate =
            new RTCIceCandidate(change.doc.data());

          peerConnection.addIceCandidate(candidate);

        }

      });

    }
  );

  showToast("Room created");

};


// ======================
// JOIN ROOM
// ======================

joinRoomBtn.onclick = async ()=>{

  roomId = roomIdInput.value;

  if(!roomId){

    showToast("Enter room ID");
    return;

  }

  loader.classList.remove("hidden");

  await setupLocalMedia();

  createPeerConnection();

  const roomRef = doc(db,"rooms",roomId);

  const roomSnapshot = await getDoc(roomRef);

  if(roomSnapshot.exists()){

    const calleeCandidatesCollection =
      collection(roomRef,"calleeCandidates");

    peerConnection.onicecandidate = async event=>{

      if(event.candidate){

        await addDoc(calleeCandidatesCollection,
          event.candidate.toJSON());

      }

    };

    const roomData = roomSnapshot.data();

    const offerDescription = roomData.offer;

    await peerConnection.setRemoteDescription(
      new RTCSessionDescription(offerDescription)
    );

    const answer = await peerConnection.createAnswer();

    await peerConnection.setLocalDescription(answer);

    const answerData = {
      answer:{
        type:answer.type,
        sdp:answer.sdp
      }
    };

    await setDoc(roomRef, answerData, { merge:true });

    // Listen ICE
    onSnapshot(
      collection(roomRef,"callerCandidates"),
      snapshot=>{

        snapshot.docChanges().forEach(change=>{

          if(change.type === "added"){

            let data = change.doc.data();

            peerConnection.addIceCandidate(
              new RTCIceCandidate(data)
            );

          }

        });

      }
    );

   console.log("Room joined successfully");
showToast("Joined room");

  }else{

    showToast("Room not found");

  }

};


// ======================
// COPY ROOM ID
// ======================

copyBtn.onclick = ()=>{

  navigator.clipboard.writeText(roomId);

  showToast("Room ID copied");

};


// ======================
// MUTE BUTTON
// ======================

muteBtn.onclick = ()=>{

  isMuted = !isMuted;

  localStream.getAudioTracks()[0].enabled = !isMuted;

  muteBtn.innerHTML = isMuted
    ? `<i class="fa-solid fa-microphone-slash"></i>`
    : `<i class="fa-solid fa-microphone"></i>`;

};


// ======================
// END CALL
// ======================

endCallBtn.onclick = ()=>{

  if(localStream){

    localStream.getTracks().forEach(track=>{
      track.stop();
    });

  }

  if(peerConnection){
    peerConnection.close();
  }

  clearInterval(timerInterval);

  callTimer.innerText = "00:00";

  connectionStatus.innerText = "Disconnected";

  remoteStatus.innerText = "Offline";

  showToast("Call ended");

};


// ======================
// ONLINE / OFFLINE
// ======================

window.addEventListener("online",()=>{

  showToast("You are online");

});

window.addEventListener("offline",()=>{

  showToast("You are offline");

});
