(() => {
  const PREFS_KEY = "chatting_online_prefs_v1";

  const prefs = loadPrefs();
  const clientId = `client-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  let roomsList = []; // [{ name, isPrivate, description, defaultJoined, messageCount }]
  let activeUsers = []; // [{ clientId, username }]
  let ownerPasscode = "";
  let ownerReports = [];
  let ownerLogs = {};
  let reportTargetMsg = null;
  let messagesByRoom = {}; // { [roomName]: Message[] }
  let replyTo = null;
  let pendingAttachment = null;
  let searchQuery = "";
  let joinFilter = "all";
  let toastTimer = null;

  const el = {
    sidebar: document.getElementById("sidebar"),
    openSidebarBtn: document.getElementById("openSidebarBtn"),
    closeSidebarBtn: document.getElementById("closeSidebarBtn"),
    connectionBadge: document.getElementById("connectionBadge"),
    statusIndicator: document.getElementById("statusIndicator"),
    connectionStatusText: document.getElementById("connectionStatusText"),
    roomList: document.getElementById("roomList"),
    addRoomBtn: document.getElementById("addRoomBtn"),
    joinRoomBtn: document.getElementById("joinRoomBtn"),
    addRoomModal: document.getElementById("addRoomModal"),
    closeAddRoomBtn: document.getElementById("closeAddRoomBtn"),
    cancelAddRoomBtn: document.getElementById("cancelAddRoomBtn"),
    addRoomForm: document.getElementById("addRoomForm"),
    newRoomNameInput: document.getElementById("newRoomNameInput"),
    newRoomDescInput: document.getElementById("newRoomDescInput"),
    newRoomPasswordGroup: document.getElementById("newRoomPasswordGroup"),
    newRoomPasswordInput: document.getElementById("newRoomPasswordInput"),
    addRoomError: document.getElementById("addRoomError"),
    joinRoomModal: document.getElementById("joinRoomModal"),
    closeJoinRoomBtn: document.getElementById("closeJoinRoomBtn"),
    joinRoomSearch: document.getElementById("joinRoomSearch"),
    joinRoomFilters: document.getElementById("joinRoomFilters"),
    joinRoomList: document.getElementById("joinRoomList"),
    usernameInput: document.getElementById("usernameInput"),
    randomizeNameBtn: document.getElementById("randomizeNameBtn"),
    changeAvatarBtn: document.getElementById("changeAvatarBtn"),
    openAvatarPickerBtn: document.getElementById("openAvatarPickerBtn"),
    profileAvatarPreview: document.getElementById("profileAvatarPreview"),
    avatarPicker: document.getElementById("avatarPicker"),
    avatarPresets: document.getElementById("avatarPresets"),
    uploadAvatarBtn: document.getElementById("uploadAvatarBtn"),
    avatarFileInput: document.getElementById("avatarFileInput"),
    resetAvatarBtn: document.getElementById("resetAvatarBtn"),
    ownerOnlyBtn: document.getElementById("ownerOnlyBtn"),
    blockedUsersBtn: document.getElementById("blockedUsersBtn"),
    blockedCountBadge: document.getElementById("blockedCountBadge"),
    blockedModal: document.getElementById("blockedModal"),
    closeBlockedModalBtn: document.getElementById("closeBlockedModalBtn"),
    blockedUsersList: document.getElementById("blockedUsersList"),
    reportModal: document.getElementById("reportModal"),
    closeReportModalBtn: document.getElementById("closeReportModalBtn"),
    cancelReportBtn: document.getElementById("cancelReportBtn"),
    reportForm: document.getElementById("reportForm"),
    reportPreview: document.getElementById("reportPreview"),
    reportReasonSelect: document.getElementById("reportReasonSelect"),
    reportDetailsInput: document.getElementById("reportDetailsInput"),
    ownerModal: document.getElementById("ownerModal"),
    closeOwnerModalBtn: document.getElementById("closeOwnerModalBtn"),
    ownerPasscodeForm: document.getElementById("ownerPasscodeForm"),
    ownerPasscodeInput: document.getElementById("ownerPasscodeInput"),
    ownerPasscodeError: document.getElementById("ownerPasscodeError"),
    cancelOwnerBtn: document.getElementById("cancelOwnerBtn"),
    ownerPanel: document.getElementById("ownerPanel"),
    ownerTabs: document.getElementById("ownerTabs"),
    ownerTabUsers: document.getElementById("ownerTabUsers"),
    ownerTabReports: document.getElementById("ownerTabReports"),
    ownerTabLogs: document.getElementById("ownerTabLogs"),
    ownerUserCount: document.getElementById("ownerUserCount"),
    ownerReportCount: document.getElementById("ownerReportCount"),
    ownerUsersList: document.getElementById("ownerUsersList"),
    ownerReportsList: document.getElementById("ownerReportsList"),
    clearAllReportsBtn: document.getElementById("clearAllReportsBtn"),
    ownerLogRoomSelect: document.getElementById("ownerLogRoomSelect"),
    ownerLogSearch: document.getElementById("ownerLogSearch"),
    refreshOwnerLogsBtn: document.getElementById("refreshOwnerLogsBtn"),
    ownerLogsList: document.getElementById("ownerLogsList"),
    kickedOverlay: document.getElementById("kickedOverlay"),
    kickedReasonText: document.getElementById("kickedReasonText"),
    currentRoomTitle: document.getElementById("currentRoomTitle"),
    currentRoomSubtitle: document.getElementById("currentRoomSubtitle"),
    searchToggleBtn: document.getElementById("searchToggleBtn"),
    searchBox: document.getElementById("searchBox"),
    searchInput: document.getElementById("searchInput"),
    exportBtn: document.getElementById("exportBtn"),
    clearBtn: document.getElementById("clearBtn"),
    themeToggleBtn: document.getElementById("themeToggleBtn"),
    messagesList: document.getElementById("messagesList"),
    scrollBottomBtn: document.getElementById("scrollBottomBtn"),
    replyBanner: document.getElementById("replyBanner"),
    replyTargetAuthor: document.getElementById("replyTargetAuthor"),
    replyTargetText: document.getElementById("replyTargetText"),
    cancelReplyBtn: document.getElementById("cancelReplyBtn"),
    attachmentBanner: document.getElementById("attachmentBanner"),
    attachmentName: document.getElementById("attachmentName"),
    removeAttachmentBtn: document.getElementById("removeAttachmentBtn"),
    fileInput: document.getElementById("fileInput"),
    attachBtn: document.getElementById("attachBtn"),
    emojiBtn: document.getElementById("emojiBtn"),
    emojiPopover: document.getElementById("emojiPopover"),
    codeBtn: document.getElementById("codeBtn"),
    messageInput: document.getElementById("messageInput"),
    sendBtn: document.getElementById("sendBtn"),
    toast: document.getElementById("toast"),
  };

  function generateRandomUsername() {
    const adjectives = [
      "Swift", "Neon", "Cosmic", "Pixel", "Sunny", "Clever", "Chill", "Lucky",
      "Brave", "Misty", "Hyper", "Velvet", "Crimson", "Golden", "Turbo", "Quiet"
    ];
    const animals = [
      "Fox", "Otter", "Panda", "Wolf", "Falcon", "Lynx", "Koala", "Dolphin",
      "Tiger", "Raven", "Gecko", "Badger", "Owl", "Corgi", "Hare", "Finch"
    ];
    const adj = adjectives[Math.floor(Math.random() * adjectives.length)];
    const animal = animals[Math.floor(Math.random() * animals.length)];
    const num = Math.floor(10 + Math.random() * 90);
    return `${adj}${animal}${num}`;
  }

  function loadPrefs() {
    const freshUsername = generateRandomUsername();
    try {
      const raw = localStorage.getItem(PREFS_KEY);
      const parsed = raw ? JSON.parse(raw) : {};
      return {
        theme: parsed.theme || "dark",
        username: freshUsername,
        avatar: parsed.avatar || null,
        activeRoom: parsed.activeRoom || "general",
        joinedRooms: parsed.joinedRooms || null, // null means use server defaultJoined on first load
        roomPasswords: parsed.roomPasswords || {},
        blockedUsers: Array.isArray(parsed.blockedUsers) ? parsed.blockedUsers : [],
      };
    } catch {
      return {
        theme: "dark",
        username: freshUsername,
        avatar: null,
        activeRoom: "general",
        joinedRooms: null,
        roomPasswords: {},
        blockedUsers: [],
      };
    }
  }

  function savePrefs() {
    try {
      localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
    } catch {
      // ignore storage quota issues
    }
  }

  function showToast(message) {
    el.toast.textContent = message;
    el.toast.classList.remove("hidden");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.toast.classList.add("hidden"), 2400);
  }

  function applyTheme() {
    document.documentElement.setAttribute("data-theme", prefs.theme);
    el.themeToggleBtn.textContent = prefs.theme === "dark" ? "☀" : "🌙";
    el.themeToggleBtn.title = prefs.theme === "dark" ? "Switch to Light theme" : "Switch to Dark theme";
  }

  function setConnectionUI(online, onlineCount) {
    el.connectionBadge.textContent = online ? "Online" : "Reconnecting";
    el.connectionBadge.classList.toggle("online", online);
    el.connectionBadge.classList.toggle("reconnecting", !online);
    el.statusIndicator.classList.toggle("offline", !online);
    if (online) {
      el.connectionStatusText.textContent = `Connected • ${onlineCount} online`;
    } else {
      el.connectionStatusText.textContent = "Reconnecting to server...";
    }
  }

  function formatTime(ts) {
    return new Date(ts).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  }

  function getAvatarColor(author) {
    if (author === prefs.username) return "var(--accent)";
    if (author === "System") return "#10b981";
    let hash = 0;
    for (let i = 0; i < author.length; i++) {
      hash = author.charCodeAt(i) + ((hash << 5) - hash);
    }
    const palette = ["#8b5cf6", "#ec4899", "#f59e0b", "#06b6d4", "#10b981"];
    return palette[Math.abs(hash) % palette.length];
  }

  function renderAvatarElement(container, author, avatarObj) {
    container.innerHTML = "";
    if (avatarObj && avatarObj.type === "image" && avatarObj.dataUrl) {
      container.style.background = "transparent";
      const img = document.createElement("img");
      img.src = avatarObj.dataUrl;
      img.alt = author;
      container.appendChild(img);
    } else if (avatarObj && avatarObj.type === "emoji" && avatarObj.value) {
      container.style.background = avatarObj.bg || "#3b82f6";
      container.textContent = avatarObj.value;
    } else {
      container.style.background = getAvatarColor(author);
      container.textContent = (author[0] || "?").toUpperCase();
    }
  }

  function renderProfileAvatar() {
    renderAvatarElement(el.profileAvatarPreview, prefs.username, prefs.avatar);
  }

  function resizeImageToAvatar(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error("Could not read image."));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error("Invalid image file."));
        img.onload = () => {
          const size = 96;
          const canvas = document.createElement("canvas");
          canvas.width = size;
          canvas.height = size;
          const ctx = canvas.getContext("2d");
          const minSide = Math.min(img.width, img.height);
          const sx = (img.width - minSide) / 2;
          const sy = (img.height - minSide) / 2;
          ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
          resolve(canvas.toDataURL("image/jpeg", 0.82));
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  function isRoomJoined(roomName) {
    return Array.isArray(prefs.joinedRooms) && prefs.joinedRooms.includes(roomName);
  }

  function markRoomJoined(roomName) {
    if (!Array.isArray(prefs.joinedRooms)) prefs.joinedRooms = [];
    if (!prefs.joinedRooms.includes(roomName)) {
      prefs.joinedRooms.push(roomName);
      savePrefs();
    }
  }

  async function apiFetch(url, options = {}) {
    const res = await fetch(url, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        ...(options.headers || {}),
      },
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || `Request failed (${res.status})`);
    }
    return data;
  }

  async function loadInitialRooms() {
    const data = await apiFetch("/api/rooms");
    roomsList = data.rooms || [];
    if (prefs.joinedRooms === null) {
      prefs.joinedRooms = roomsList.filter((r) => r.defaultJoined).map((r) => r.name);
      if (prefs.joinedRooms.length === 0 && roomsList.length > 0) {
        prefs.joinedRooms = [roomsList[0].name];
      }
      savePrefs();
    }
    if (!roomsList.some((r) => r.name === prefs.activeRoom) || !isRoomJoined(prefs.activeRoom)) {
      prefs.activeRoom = prefs.joinedRooms[0] || "general";
      savePrefs();
    }
    setConnectionUI(true, data.onlineCount || 1);
    renderRooms();
    await loadRoomMessages(prefs.activeRoom);
  }

  async function loadRoomMessages(roomName) {
    const pw = prefs.roomPasswords[roomName] || "";
    try {
      const data = await apiFetch(`/api/rooms/${encodeURIComponent(roomName)}/messages`, {
        headers: pw ? { "x-room-password": pw } : {},
      });
      messagesByRoom[roomName] = data.messages || [];
      renderMessages(true);
    } catch (err) {
      messagesByRoom[roomName] = [];
      renderMessages(true);
      showToast(err.message);
    }
  }

  function renderRooms() {
    el.roomList.innerHTML = "";
    roomsList.forEach((room) => {
      if (!isRoomJoined(room.name)) return;
      const li = document.createElement("li");
      const btn = document.createElement("button");
      btn.className = `room-item${room.name === prefs.activeRoom ? " active" : ""}`;
      btn.setAttribute("role", "option");
      btn.setAttribute("aria-selected", String(room.name === prefs.activeRoom));

      const label = document.createElement("span");
      label.textContent = `${room.isPrivate ? "🔒" : "#"} ${room.name}`;

      const count = document.createElement("span");
      count.className = "room-count";
      count.textContent = room.messageCount;

      btn.append(label, count);
      btn.addEventListener("click", () => switchRoom(room.name));
      li.appendChild(btn);
      el.roomList.appendChild(li);
    });
  }

  function renderMessageText(container, text) {
    const parts = text.split(/(```[\s\S]*?```)/g);
    parts.forEach((part) => {
      if (part.startsWith("```") && part.endsWith("```") && part.length >= 6) {
        const pre = document.createElement("pre");
        const code = document.createElement("code");
        code.textContent = part.slice(3, -3).replace(/^\n/, "");
        pre.appendChild(code);
        container.appendChild(pre);
      } else if (part) {
        const span = document.createElement("span");
        span.textContent = part;
        container.appendChild(span);
      }
    });
  }

  function renderMessages(scrollToBottom = true) {
    const messages = (messagesByRoom[prefs.activeRoom] || []).filter(
      (m) => !prefs.blockedUsers.includes(m.author)
    );
    const filtered = searchQuery
      ? messages.filter(
          (m) =>
            m.text.toLowerCase().includes(searchQuery) ||
            m.author.toLowerCase().includes(searchQuery)
        )
      : messages;

    const activeMeta = roomsList.find((r) => r.name === prefs.activeRoom) || { isPrivate: false, description: "" };
    el.currentRoomTitle.textContent = `${activeMeta.isPrivate ? "🔒" : "#"} ${prefs.activeRoom}`;
    el.currentRoomSubtitle.textContent = activeMeta.description
      ? `${activeMeta.description} • ${activeMeta.isPrivate ? "Password-locked" : "Public"} live room`
      : `${activeMeta.isPrivate ? "Password-locked" : "Public"} live room`;
    el.messageInput.placeholder = `Message #${prefs.activeRoom} as ${prefs.username}...`;
    el.messagesList.innerHTML = "";

    if (filtered.length === 0) {
      const empty = document.createElement("div");
      empty.className = "empty-state";
      const h2 = document.createElement("h2");
      h2.textContent = searchQuery ? "No matching messages" : `Welcome to #${prefs.activeRoom}`;
      const p = document.createElement("p");
      p.textContent = searchQuery
        ? `No messages matched "${searchQuery}".`
        : "No messages yet. Say hello to everyone online!";
      empty.append(h2, p);
      el.messagesList.appendChild(empty);
      return;
    }

    filtered.forEach((msg) => {
      const isSelf = msg.author === prefs.username;
      const row = document.createElement("div");
      row.className = `message-row ${isSelf ? "self" : "other"}`;

      const avatar = document.createElement("div");
      avatar.className = "msg-avatar";
      const msgAvatar = msg.authorAvatar || (isSelf ? prefs.avatar : null);
      renderAvatarElement(avatar, msg.author, msgAvatar);

      const content = document.createElement("div");
      content.className = "msg-content";

      const meta = document.createElement("div");
      meta.className = "msg-meta";
      const authorEl = document.createElement("span");
      authorEl.className = "msg-author";
      authorEl.textContent = msg.author;
      const timeEl = document.createElement("span");
      timeEl.textContent = formatTime(msg.timestamp);
      meta.append(authorEl, timeEl);

      const bubble = document.createElement("div");
      bubble.className = "msg-bubble";

      if (msg.replyTo) {
        const quote = document.createElement("div");
        quote.className = "msg-reply-quote";
        quote.textContent = `${msg.replyTo.author}: ${msg.replyTo.text || "[Attachment]"}`;
        bubble.appendChild(quote);
      }

      if (msg.text) {
        renderMessageText(bubble, msg.text);
      }

      if (msg.attachment) {
        const attWrap = document.createElement("div");
        attWrap.className = "msg-attachment";
        if (msg.attachment.dataUrl && msg.attachment.type.startsWith("image/")) {
          const img = document.createElement("img");
          img.src = msg.attachment.dataUrl;
          img.alt = msg.attachment.name;
          attWrap.appendChild(img);
        } else {
          const chip = document.createElement("div");
          chip.className = "msg-file-chip";
          chip.textContent = `📎 ${msg.attachment.name} (${msg.attachment.sizeLabel})`;
          attWrap.appendChild(chip);
        }
        bubble.appendChild(attWrap);
      }

      const actions = document.createElement("div");
      actions.className = "msg-actions";
      actions.append(
        createMsgActionBtn("Reply", () => setReply(msg)),
        createMsgActionBtn("👍", () => toggleReaction(msg.id, "👍")),
        createMsgActionBtn("Copy", () => copyMessage(msg.text)),
        createMsgActionBtn("Delete", () => deleteMessage(msg.id))
      );
      if (!isSelf && msg.author !== "System") {
        actions.append(
          createMsgActionBtn("Report", () => openReportModal(msg)),
          createMsgActionBtn("Block", () => blockUser(msg.author))
        );
      }

      content.append(meta, bubble);

      const reactions = msg.reactions || {};
      const reactionEntries = Object.entries(reactions).filter(([, count]) => count > 0);
      if (reactionEntries.length > 0) {
        const reactionsRow = document.createElement("div");
        reactionsRow.className = "msg-reactions";
        reactionEntries.forEach(([emoji, count]) => {
          const pill = document.createElement("button");
          pill.className = "reaction-pill";
          pill.textContent = `${emoji} ${count}`;
          pill.addEventListener("click", () => toggleReaction(msg.id, emoji));
          reactionsRow.appendChild(pill);
        });
        content.appendChild(reactionsRow);
      }

      content.appendChild(actions);
      row.append(avatar, content);
      el.messagesList.appendChild(row);
    });

    if (scrollToBottom) {
      el.messagesList.scrollTop = el.messagesList.scrollHeight;
    }
  }

  function createMsgActionBtn(label, onClick) {
    const btn = document.createElement("button");
    btn.className = "msg-action-btn";
    btn.type = "button";
    btn.textContent = label;
    btn.addEventListener("click", onClick);
    return btn;
  }

  async function switchRoom(roomName) {
    prefs.activeRoom = roomName;
    clearReply();
    savePrefs();
    renderRooms();
    el.sidebar.classList.remove("open");
    await loadRoomMessages(roomName);
  }

  // Add Room Modal
  function openAddRoomModal() {
    el.addRoomForm.reset();
    el.newRoomPasswordGroup.classList.add("hidden");
    el.addRoomError.classList.add("hidden");
    el.addRoomModal.classList.remove("hidden");
    el.newRoomNameInput.focus();
  }

  function closeAddRoomModal() {
    el.addRoomModal.classList.add("hidden");
  }

  async function handleAddRoomSubmit(e) {
    e.preventDefault();
    const name = el.newRoomNameInput.value;
    const description = el.newRoomDescInput.value.trim();
    const privacy = el.addRoomForm.querySelector('input[name="roomPrivacy"]:checked')?.value || "public";
    const isPrivate = privacy === "private";
    const password = el.newRoomPasswordInput.value;

    try {
      const data = await apiFetch("/api/rooms", {
        method: "POST",
        body: JSON.stringify({ name, description, isPrivate, password }),
      });
      if (isPrivate) {
        prefs.roomPasswords[data.room] = password;
      }
      markRoomJoined(data.room);
      closeAddRoomModal();
      const refreshed = await apiFetch("/api/rooms");
      roomsList = refreshed.rooms || [];
      await switchRoom(data.room);
      showToast(`Created ${isPrivate ? "🔒" : "#"} ${data.room}`);
    } catch (err) {
      el.addRoomError.textContent = err.message;
      el.addRoomError.classList.remove("hidden");
    }
  }

  // Join Room Modal
  function openJoinRoomModal() {
    el.joinRoomSearch.value = "";
    joinFilter = "all";
    el.joinRoomFilters.querySelectorAll(".filter-pill").forEach((pill) => {
      pill.classList.toggle("active", pill.dataset.filter === "all");
    });
    renderJoinRoomList();
    el.joinRoomModal.classList.remove("hidden");
    el.joinRoomSearch.focus();
  }

  function closeJoinRoomModal() {
    el.joinRoomModal.classList.add("hidden");
  }

  function renderJoinRoomList() {
    const query = el.joinRoomSearch.value.trim().toLowerCase();
    const filtered = roomsList.filter((room) => {
      const joined = isRoomJoined(room.name);
      if (joinFilter === "public" && room.isPrivate) return false;
      if (joinFilter === "private" && !room.isPrivate) return false;
      if (joinFilter === "joined" && !joined) return false;

      if (!query) return true;
      return (
        room.name.toLowerCase().includes(query) ||
        (room.description || "").toLowerCase().includes(query)
      );
    });

    el.joinRoomList.innerHTML = "";

    if (filtered.length === 0) {
      const empty = document.createElement("div");
      empty.className = "empty-state";
      empty.style.padding = "24px 0";
      const p = document.createElement("p");
      p.textContent = "No rooms match your search or filter.";
      empty.appendChild(p);
      el.joinRoomList.appendChild(empty);
      return;
    }

    filtered.forEach((room) => {
      const joined = isRoomJoined(room.name);
      const card = document.createElement("div");
      card.className = "join-room-card";

      const top = document.createElement("div");
      top.className = "join-room-top";

      const info = document.createElement("div");
      info.className = "join-room-info";

      const nameRow = document.createElement("div");
      nameRow.className = "join-room-name-row";

      const title = document.createElement("span");
      title.textContent = `${room.isPrivate ? "🔒" : "#"} ${room.name}`;

      const visBadge = document.createElement("span");
      visBadge.className = "room-badge";
      visBadge.textContent = room.isPrivate ? "Private" : "Public";

      const countBadge = document.createElement("span");
      countBadge.className = "room-badge";
      countBadge.textContent = `${room.messageCount} msg${room.messageCount === 1 ? "" : "s"}`;

      nameRow.append(title, visBadge, countBadge);

      if (joined) {
        const joinedBadge = document.createElement("span");
        joinedBadge.className = "room-badge joined";
        joinedBadge.textContent = "Joined";
        nameRow.appendChild(joinedBadge);
      }

      info.appendChild(nameRow);

      if (room.description) {
        const desc = document.createElement("div");
        desc.className = "join-room-desc";
        desc.textContent = room.description;
        info.appendChild(desc);
      }

      const actionBtn = document.createElement("button");
      actionBtn.type = "button";
      actionBtn.className = joined ? "action-btn" : "sidebar-action-btn primary";
      actionBtn.textContent = joined ? "Open" : room.isPrivate ? "Unlock" : "Join";

      top.append(info, actionBtn);
      card.appendChild(top);

      if (joined) {
        actionBtn.addEventListener("click", async () => {
          closeJoinRoomModal();
          await switchRoom(room.name);
        });
      } else if (!room.isPrivate) {
        actionBtn.addEventListener("click", async () => {
          try {
            await apiFetch(`/api/rooms/${encodeURIComponent(room.name)}/join`, {
              method: "POST",
              body: JSON.stringify({}),
            });
            markRoomJoined(room.name);
            closeJoinRoomModal();
            await switchRoom(room.name);
            showToast(`Joined #${room.name}`);
          } catch (err) {
            showToast(err.message);
          }
        });
      } else {
        const unlockRow = document.createElement("div");
        unlockRow.className = "join-unlock-row hidden";

        const pwInput = document.createElement("input");
        pwInput.type = "password";
        pwInput.placeholder = "Enter room password...";
        pwInput.setAttribute("aria-label", `Password for ${room.name}`);

        const submitPwBtn = document.createElement("button");
        submitPwBtn.type = "button";
        submitPwBtn.className = "sidebar-action-btn primary";
        submitPwBtn.textContent = "Join";

        const errText = document.createElement("p");
        errText.className = "form-error hidden";

        const attemptUnlock = async () => {
          try {
            await apiFetch(`/api/rooms/${encodeURIComponent(room.name)}/join`, {
              method: "POST",
              body: JSON.stringify({ password: pwInput.value }),
            });
            prefs.roomPasswords[room.name] = pwInput.value;
            markRoomJoined(room.name);
            closeJoinRoomModal();
            await switchRoom(room.name);
            showToast(`Unlocked & joined 🔒 ${room.name}`);
          } catch (err) {
            errText.textContent = err.message;
            errText.classList.remove("hidden");
            pwInput.focus();
          }
        };

        submitPwBtn.addEventListener("click", attemptUnlock);
        pwInput.addEventListener("keydown", (ev) => {
          if (ev.key === "Enter") {
            ev.preventDefault();
            attemptUnlock();
          }
        });

        unlockRow.append(pwInput, submitPwBtn);
        card.append(unlockRow, errText);

        actionBtn.addEventListener("click", () => {
          unlockRow.classList.toggle("hidden");
          if (!unlockRow.classList.contains("hidden")) {
            pwInput.focus();
          }
        });
      }

      el.joinRoomList.appendChild(card);
    });
  }

  function setReply(msg) {
    replyTo = { id: msg.id, author: msg.author, text: msg.text };
    el.replyTargetAuthor.textContent = msg.author;
    el.replyTargetText.textContent = msg.text || "[Attachment]";
    el.replyBanner.classList.remove("hidden");
    el.messageInput.focus();
  }

  function clearReply() {
    replyTo = null;
    el.replyBanner.classList.add("hidden");
  }

  function clearAttachment() {
    pendingAttachment = null;
    el.fileInput.value = "";
    el.attachmentBanner.classList.add("hidden");
  }

  async function toggleReaction(msgId, emoji) {
    try {
      await apiFetch(
        `/api/rooms/${encodeURIComponent(prefs.activeRoom)}/messages/${encodeURIComponent(msgId)}/react`,
        {
          method: "POST",
          body: JSON.stringify({ emoji }),
        }
      );
    } catch (err) {
      showToast(err.message);
    }
  }

  async function copyMessage(text) {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      showToast("Copied message to clipboard");
    } catch {
      showToast("Could not copy to clipboard");
    }
  }

  async function deleteMessage(msgId) {
    try {
      await apiFetch(
        `/api/rooms/${encodeURIComponent(prefs.activeRoom)}/messages/${encodeURIComponent(msgId)}`,
        { method: "DELETE" }
      );
      showToast("Message deleted");
    } catch (err) {
      showToast(err.message);
    }
  }

  async function sendMessage() {
    const text = el.messageInput.value.trim();
    if (!text && !pendingAttachment) return;

    const payload = {
      author: prefs.username || "Anonymous",
      authorAvatar: prefs.avatar || null,
      text,
      replyTo: replyTo ? { ...replyTo } : null,
      attachment: pendingAttachment ? { ...pendingAttachment } : null,
    };

    try {
      await apiFetch(`/api/rooms/${encodeURIComponent(prefs.activeRoom)}/messages`, {
        method: "POST",
        body: JSON.stringify(payload),
      });
      el.messageInput.value = "";
      autoResizeInput();
      clearReply();
      clearAttachment();
    } catch (err) {
      showToast(err.message);
    }
  }

  function exportChat() {
    const messages = messagesByRoom[prefs.activeRoom] || [];
    if (messages.length === 0) {
      showToast("Nothing to export in this room.");
      return;
    }
    const lines = [
      `# #${prefs.activeRoom} — ChatTing Export`,
      `Exported: ${new Date().toLocaleString()}`,
      "",
      ...messages.map((m) => {
        const time = formatTime(m.timestamp);
        const att = m.attachment ? ` [Attachment: ${m.attachment.name}]` : "";
        return `**[${time}] ${m.author}:** ${m.text}${att}`;
      }),
    ];
    const blob = new Blob([lines.join("\n")], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `chatting-${prefs.activeRoom}.md`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(`Exported #${prefs.activeRoom}.md`);
  }

  async function clearCurrentRoom() {
    const messages = messagesByRoom[prefs.activeRoom] || [];
    if (messages.length === 0) {
      showToast("Room is already empty.");
      return;
    }
    if (!confirm(`Clear all ${messages.length} message(s) in #${prefs.activeRoom} for everyone?`)) {
      return;
    }
    try {
      await apiFetch(`/api/rooms/${encodeURIComponent(prefs.activeRoom)}/clear`, {
        method: "POST",
      });
      showToast(`Cleared #${prefs.activeRoom}`);
    } catch (err) {
      showToast(err.message);
    }
  }

  function autoResizeInput() {
    el.messageInput.style.height = "auto";
    el.messageInput.style.height = `${Math.min(el.messageInput.scrollHeight, 140)}px`;
  }

  function insertAtCursor(snippet) {
    const input = el.messageInput;
    const start = input.selectionStart ?? input.value.length;
    const end = input.selectionEnd ?? input.value.length;
    input.value = input.value.slice(0, start) + snippet + input.value.slice(end);
    const nextPos = start + snippet.length;
    input.setSelectionRange(nextPos, nextPos);
    input.focus();
    autoResizeInput();
  }

  function updateBlockedBadge() {
    el.blockedCountBadge.textContent = prefs.blockedUsers.length;
  }

  function blockUser(username) {
    if (!username || prefs.blockedUsers.includes(username)) return;
    prefs.blockedUsers.push(username);
    savePrefs();
    updateBlockedBadge();
    renderMessages(false);
    showToast(`Blocked ${username}`);
  }

  function unblockUser(username) {
    prefs.blockedUsers = prefs.blockedUsers.filter((u) => u !== username);
    savePrefs();
    updateBlockedBadge();
    renderBlockedUsersList();
    renderMessages(false);
    showToast(`Unblocked ${username}`);
  }

  function openBlockedModal() {
    renderBlockedUsersList();
    el.blockedModal.classList.remove("hidden");
  }

  function closeBlockedModal() {
    el.blockedModal.classList.add("hidden");
  }

  function renderBlockedUsersList() {
    el.blockedUsersList.innerHTML = "";
    if (prefs.blockedUsers.length === 0) {
      const p = document.createElement("p");
      p.className = "helper-text";
      p.textContent = "You haven't blocked anyone.";
      el.blockedUsersList.appendChild(p);
      return;
    }
    prefs.blockedUsers.forEach((username) => {
      const row = document.createElement("div");
      row.className = "owner-user-row";
      const name = document.createElement("span");
      name.className = "owner-user-name";
      name.textContent = username;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "action-btn";
      btn.textContent = "Unblock";
      btn.addEventListener("click", () => unblockUser(username));
      row.append(name, btn);
      el.blockedUsersList.appendChild(row);
    });
  }

  function openReportModal(msg) {
    reportTargetMsg = msg;
    el.reportForm.reset();
    el.reportPreview.textContent = `${msg.author} in #${prefs.activeRoom}: "${msg.text || "[Attachment]"}"`;
    el.reportModal.classList.remove("hidden");
  }

  function closeReportModal() {
    reportTargetMsg = null;
    el.reportModal.classList.add("hidden");
  }

  function switchOwnerTab(tabName) {
    el.ownerTabs.querySelectorAll(".filter-pill").forEach((pill) => {
      pill.classList.toggle("active", pill.dataset.ownerTab === tabName);
    });
    el.ownerTabUsers.classList.toggle("hidden", tabName !== "users");
    el.ownerTabReports.classList.toggle("hidden", tabName !== "reports");
    el.ownerTabLogs.classList.toggle("hidden", tabName !== "logs");
  }

  function renderOwnerReportsList() {
    el.ownerReportCount.textContent = ownerReports.length;
    el.ownerReportsList.innerHTML = "";

    if (ownerReports.length === 0) {
      const p = document.createElement("p");
      p.className = "helper-text";
      p.textContent = "No reports submitted.";
      el.ownerReportsList.appendChild(p);
      return;
    }

    ownerReports.forEach((rep) => {
      const card = document.createElement("div");
      card.className = "owner-report-card";

      const header = document.createElement("div");
      header.className = "owner-report-header";
      const title = document.createElement("strong");
      title.textContent = `${rep.reportedAuthor} • #${rep.room}`;
      const time = document.createElement("span");
      time.className = "muted";
      time.textContent = new Date(rep.timestamp).toLocaleString();
      header.append(title, time);

      const meta = document.createElement("div");
      meta.className = "helper-text";
      meta.textContent = `Reason: ${rep.reason} • Reported by ${rep.reporter}`;

      const snippet = document.createElement("div");
      snippet.className = "report-preview";
      snippet.textContent = rep.messageText || "[Attachment]";

      card.append(header, meta, snippet);

      if (rep.details) {
        const details = document.createElement("div");
        details.className = "helper-text";
        details.textContent = `Details: ${rep.details}`;
        card.appendChild(details);
      }

      const actions = document.createElement("div");
      actions.className = "owner-report-actions";

      const onlineTarget = activeUsers.find(
        (u) => u.username === rep.reportedAuthor && u.clientId !== clientId
      );
      if (onlineTarget) {
        const kickBtn = document.createElement("button");
        kickBtn.type = "button";
        kickBtn.className = "action-btn danger";
        kickBtn.textContent = "Kick User";
        kickBtn.addEventListener("click", async () => {
          try {
            const data = await apiFetch("/api/owner/kick", {
              method: "POST",
              body: JSON.stringify({ passcode: ownerPasscode, targetClientId: onlineTarget.clientId }),
            });
            activeUsers = data.users || activeUsers;
            renderOwnerUsersList();
            showToast(`Kicked ${onlineTarget.username}`);
          } catch (err) {
            showToast(err.message);
          }
        });
        actions.appendChild(kickBtn);
      }

      const dismissBtn = document.createElement("button");
      dismissBtn.type = "button";
      dismissBtn.className = "action-btn";
      dismissBtn.textContent = "Dismiss";
      dismissBtn.addEventListener("click", async () => {
        try {
          const data = await apiFetch("/api/owner/reports/dismiss", {
            method: "POST",
            body: JSON.stringify({ passcode: ownerPasscode, reportId: rep.id }),
          });
          ownerReports = data.reports || [];
          renderOwnerReportsList();
        } catch (err) {
          showToast(err.message);
        }
      });
      actions.appendChild(dismissBtn);

      card.appendChild(actions);
      el.ownerReportsList.appendChild(card);
    });
  }

  function populateOwnerLogRooms() {
    const current = el.ownerLogRoomSelect.value || "all";
    el.ownerLogRoomSelect.innerHTML = "";
    const allOpt = document.createElement("option");
    allOpt.value = "all";
    allOpt.textContent = "All Rooms";
    el.ownerLogRoomSelect.appendChild(allOpt);

    Object.keys(ownerLogs).forEach((roomName) => {
      const opt = document.createElement("option");
      opt.value = roomName;
      opt.textContent = `#${roomName}`;
      el.ownerLogRoomSelect.appendChild(opt);
    });
    el.ownerLogRoomSelect.value = current;
  }

  function renderOwnerLogsList() {
    const selectedRoom = el.ownerLogRoomSelect.value || "all";
    const query = el.ownerLogSearch.value.trim().toLowerCase();
    const entries = [];

    Object.entries(ownerLogs).forEach(([roomName, msgs]) => {
      if (selectedRoom !== "all" && roomName !== selectedRoom) return;
      (msgs || []).forEach((m) => {
        if (
          query &&
          !(m.text || "").toLowerCase().includes(query) &&
          !(m.author || "").toLowerCase().includes(query)
        ) {
          return;
        }
        entries.push({ roomName, ...m });
      });
    });

    entries.sort((a, b) => b.timestamp - a.timestamp);
    el.ownerLogsList.innerHTML = "";

    if (entries.length === 0) {
      const p = document.createElement("p");
      p.className = "helper-text";
      p.textContent = "No matching chat log entries.";
      el.ownerLogsList.appendChild(p);
      return;
    }

    entries.slice(0, 200).forEach((entry) => {
      const row = document.createElement("div");
      row.className = "owner-log-entry";

      const meta = document.createElement("div");
      meta.className = "owner-log-meta";
      const left = document.createElement("span");
      left.textContent = `#${entry.roomName} • ${entry.author}`;
      const right = document.createElement("span");
      right.textContent = new Date(entry.timestamp).toLocaleString();
      meta.append(left, right);

      const body = document.createElement("div");
      body.textContent = entry.text || (entry.attachment ? `[Attachment: ${entry.attachment.name}]` : "");

      row.append(meta, body);
      el.ownerLogsList.appendChild(row);
    });
  }

  function syncPresence() {
    apiFetch("/api/presence", {
      method: "POST",
      body: JSON.stringify({ clientId, username: prefs.username }),
    }).catch(() => {});
  }

  function openOwnerModal() {
    ownerPasscode = "";
    el.ownerPasscodeForm.reset();
    el.ownerPasscodeError.classList.add("hidden");
    el.ownerPasscodeForm.classList.remove("hidden");
    el.ownerPanel.classList.add("hidden");
    el.ownerModal.classList.remove("hidden");
    el.ownerPasscodeInput.focus();
  }

  function closeOwnerModal() {
    el.ownerModal.classList.add("hidden");
  }

  function renderOwnerUsersList() {
    el.ownerUserCount.textContent = activeUsers.length;
    el.ownerUsersList.innerHTML = "";

    if (activeUsers.length === 0) {
      const p = document.createElement("p");
      p.className = "helper-text";
      p.textContent = "No active users online.";
      el.ownerUsersList.appendChild(p);
      return;
    }

    activeUsers.forEach((user) => {
      const row = document.createElement("div");
      row.className = "owner-user-row";

      const info = document.createElement("div");
      info.className = "owner-user-info";

      const name = document.createElement("span");
      name.className = "owner-user-name";
      name.textContent = user.username;
      info.appendChild(name);

      if (user.clientId === clientId) {
        const youBadge = document.createElement("span");
        youBadge.className = "room-badge joined";
        youBadge.textContent = "You";
        info.appendChild(youBadge);
      }

      const kickBtn = document.createElement("button");
      kickBtn.type = "button";
      kickBtn.className = "action-btn danger";
      kickBtn.textContent = "Kick";
      kickBtn.disabled = user.clientId === clientId;
      if (user.clientId === clientId) {
        kickBtn.title = "Cannot kick yourself";
      }
      kickBtn.addEventListener("click", async () => {
        try {
          const data = await apiFetch("/api/owner/kick", {
            method: "POST",
            body: JSON.stringify({ passcode: ownerPasscode, targetClientId: user.clientId }),
          });
          activeUsers = data.users || activeUsers;
          renderOwnerUsersList();
          showToast(`Kicked ${user.username}`);
        } catch (err) {
          showToast(err.message);
        }
      });

      row.append(info, kickBtn);
      el.ownerUsersList.appendChild(row);
    });
  }

  function connectSSE() {
    const sseUrl = `/events?clientId=${encodeURIComponent(clientId)}&username=${encodeURIComponent(prefs.username)}`;
    const es = new EventSource(sseUrl);

    es.addEventListener("connected", (e) => {
      const data = JSON.parse(e.data);
      activeUsers = data.users || activeUsers;
      setConnectionUI(true, data.onlineCount || 1);
    });

    es.addEventListener("presence", (e) => {
      const data = JSON.parse(e.data);
      activeUsers = data.users || activeUsers;
      setConnectionUI(true, data.onlineCount || 1);
      if (!el.ownerPanel.classList.contains("hidden")) {
        renderOwnerUsersList();
      }
    });

    es.addEventListener("kicked", (e) => {
      const data = JSON.parse(e.data || "{}");
      es.close();
      setConnectionUI(false, 0);
      el.kickedReasonText.textContent = data.reason || "You have been kicked off the site by the owner.";
      el.kickedOverlay.classList.remove("hidden");
    });

    es.addEventListener("report_created", (e) => {
      const data = JSON.parse(e.data);
      if (data.report && ownerPasscode && !el.ownerPanel.classList.contains("hidden")) {
        ownerReports.unshift(data.report);
        renderOwnerReportsList();
      }
    });

    es.addEventListener("rooms_updated", (e) => {
      const data = JSON.parse(e.data);
      roomsList = data.rooms || roomsList;
      renderRooms();
      if (!el.joinRoomModal.classList.contains("hidden")) {
        renderJoinRoomList();
      }
    });

    es.addEventListener("message_created", (e) => {
      const data = JSON.parse(e.data);
      if (data.rooms) {
        roomsList = data.rooms;
        renderRooms();
      }
      if (data.room === prefs.activeRoom) {
        messagesByRoom[data.room] = messagesByRoom[data.room] || [];
        if (!messagesByRoom[data.room].some((m) => m.id === data.message.id)) {
          messagesByRoom[data.room].push(data.message);
        }
        renderMessages(true);
      }
    });

    es.addEventListener("message_updated", (e) => {
      const data = JSON.parse(e.data);
      if (data.room === prefs.activeRoom && messagesByRoom[data.room]) {
        const idx = messagesByRoom[data.room].findIndex((m) => m.id === data.message.id);
        if (idx !== -1) {
          messagesByRoom[data.room][idx] = data.message;
          renderMessages(false);
        }
      }
    });

    es.addEventListener("message_deleted", (e) => {
      const data = JSON.parse(e.data);
      if (data.rooms) {
        roomsList = data.rooms;
        renderRooms();
      }
      if (data.room === prefs.activeRoom && messagesByRoom[data.room]) {
        messagesByRoom[data.room] = messagesByRoom[data.room].filter((m) => m.id !== data.msgId);
        renderMessages(false);
      }
    });

    es.addEventListener("room_cleared", (e) => {
      const data = JSON.parse(e.data);
      if (data.rooms) {
        roomsList = data.rooms;
        renderRooms();
      }
      if (data.room === prefs.activeRoom) {
        messagesByRoom[data.room] = [];
        renderMessages(true);
      }
    });

    es.onerror = () => {
      setConnectionUI(false, 0);
    };
  }

  // Event Listeners
  el.openSidebarBtn.addEventListener("click", () => el.sidebar.classList.add("open"));
  el.closeSidebarBtn.addEventListener("click", () => el.sidebar.classList.remove("open"));
  el.addRoomBtn.addEventListener("click", openAddRoomModal);
  el.joinRoomBtn.addEventListener("click", openJoinRoomModal);

  el.closeAddRoomBtn.addEventListener("click", closeAddRoomModal);
  el.cancelAddRoomBtn.addEventListener("click", closeAddRoomModal);
  el.addRoomModal.addEventListener("click", (e) => {
    if (e.target === el.addRoomModal) closeAddRoomModal();
  });
  el.addRoomForm.addEventListener("change", (e) => {
    if (e.target.name === "roomPrivacy") {
      const isPrivate = e.target.value === "private";
      el.newRoomPasswordGroup.classList.toggle("hidden", !isPrivate);
      if (isPrivate) el.newRoomPasswordInput.focus();
    }
  });
  el.addRoomForm.addEventListener("submit", handleAddRoomSubmit);

  el.closeJoinRoomBtn.addEventListener("click", closeJoinRoomModal);
  el.joinRoomModal.addEventListener("click", (e) => {
    if (e.target === el.joinRoomModal) closeJoinRoomModal();
  });
  el.joinRoomSearch.addEventListener("input", renderJoinRoomList);
  el.joinRoomFilters.addEventListener("click", (e) => {
    const pill = e.target.closest(".filter-pill");
    if (!pill) return;
    joinFilter = pill.dataset.filter;
    el.joinRoomFilters.querySelectorAll(".filter-pill").forEach((p) => {
      p.classList.toggle("active", p === pill);
    });
    renderJoinRoomList();
  });

  el.usernameInput.value = prefs.username;
  el.usernameInput.addEventListener("input", () => {
    prefs.username = el.usernameInput.value.trim() || "Anonymous";
    renderProfileAvatar();
    renderMessages(false);
    syncPresence();
  });

  el.randomizeNameBtn.addEventListener("click", () => {
    prefs.username = generateRandomUsername();
    el.usernameInput.value = prefs.username;
    renderProfileAvatar();
    renderMessages(false);
    syncPresence();
    showToast(`Username changed to ${prefs.username}`);
  });

  el.blockedUsersBtn.addEventListener("click", openBlockedModal);
  el.closeBlockedModalBtn.addEventListener("click", closeBlockedModal);
  el.blockedModal.addEventListener("click", (e) => {
    if (e.target === el.blockedModal) closeBlockedModal();
  });

  el.closeReportModalBtn.addEventListener("click", closeReportModal);
  el.cancelReportBtn.addEventListener("click", closeReportModal);
  el.reportModal.addEventListener("click", (e) => {
    if (e.target === el.reportModal) closeReportModal();
  });
  el.reportForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!reportTargetMsg) return;
    try {
      await apiFetch("/api/reports", {
        method: "POST",
        body: JSON.stringify({
          reporter: prefs.username,
          reportedAuthor: reportTargetMsg.author,
          room: prefs.activeRoom,
          messageId: reportTargetMsg.id,
          messageText: reportTargetMsg.text || "[Attachment]",
          reason: el.reportReasonSelect.value,
          details: el.reportDetailsInput.value.trim(),
        }),
      });
      closeReportModal();
      showToast("Report submitted to the owner");
    } catch (err) {
      showToast(err.message);
    }
  });

  el.ownerOnlyBtn.addEventListener("click", openOwnerModal);
  el.closeOwnerModalBtn.addEventListener("click", closeOwnerModal);
  el.cancelOwnerBtn.addEventListener("click", closeOwnerModal);
  el.ownerModal.addEventListener("click", (e) => {
    if (e.target === el.ownerModal) closeOwnerModal();
  });
  el.ownerPasscodeForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const passcode = el.ownerPasscodeInput.value;
    try {
      const data = await apiFetch("/api/owner/verify", {
        method: "POST",
        body: JSON.stringify({ passcode }),
      });
      ownerPasscode = passcode;
      activeUsers = data.users || activeUsers;
      ownerReports = data.reports || [];
      ownerLogs = data.logs || {};
      el.ownerPasscodeForm.classList.add("hidden");
      el.ownerPanel.classList.remove("hidden");
      switchOwnerTab("users");
      renderOwnerUsersList();
      renderOwnerReportsList();
      populateOwnerLogRooms();
      renderOwnerLogsList();
    } catch (err) {
      el.ownerPasscodeError.textContent = err.message;
      el.ownerPasscodeError.classList.remove("hidden");
      el.ownerPasscodeInput.focus();
    }
  });

  el.ownerTabs.addEventListener("click", (e) => {
    const pill = e.target.closest(".filter-pill");
    if (!pill) return;
    switchOwnerTab(pill.dataset.ownerTab);
  });

  el.clearAllReportsBtn.addEventListener("click", async () => {
    if (ownerReports.length === 0) return;
    try {
      const data = await apiFetch("/api/owner/reports/dismiss", {
        method: "POST",
        body: JSON.stringify({ passcode: ownerPasscode }),
      });
      ownerReports = data.reports || [];
      renderOwnerReportsList();
      showToast("All reports cleared");
    } catch (err) {
      showToast(err.message);
    }
  });

  el.ownerLogRoomSelect.addEventListener("change", renderOwnerLogsList);
  el.ownerLogSearch.addEventListener("input", renderOwnerLogsList);
  el.refreshOwnerLogsBtn.addEventListener("click", async () => {
    try {
      const data = await apiFetch("/api/owner/logs", {
        method: "POST",
        body: JSON.stringify({ passcode: ownerPasscode }),
      });
      ownerReports = data.reports || ownerReports;
      ownerLogs = data.logs || ownerLogs;
      renderOwnerReportsList();
      populateOwnerLogRooms();
      renderOwnerLogsList();
      showToast("Logs & reports refreshed");
    } catch (err) {
      showToast(err.message);
    }
  });

  const toggleAvatarPicker = () => el.avatarPicker.classList.toggle("hidden");
  el.changeAvatarBtn.addEventListener("click", toggleAvatarPicker);
  el.openAvatarPickerBtn.addEventListener("click", toggleAvatarPicker);

  el.avatarPresets.addEventListener("click", (e) => {
    const btn = e.target.closest(".avatar-preset-btn");
    if (!btn) return;
    prefs.avatar = { type: "emoji", value: btn.dataset.emoji, bg: btn.dataset.bg };
    savePrefs();
    renderProfileAvatar();
    el.avatarPicker.classList.add("hidden");
    showToast("Profile picture updated");
  });

  el.uploadAvatarBtn.addEventListener("click", () => el.avatarFileInput.click());
  el.avatarFileInput.addEventListener("change", async () => {
    const file = el.avatarFileInput.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await resizeImageToAvatar(file);
      prefs.avatar = { type: "image", dataUrl };
      savePrefs();
      renderProfileAvatar();
      el.avatarPicker.classList.add("hidden");
      showToast("Profile picture updated");
    } catch (err) {
      showToast(err.message);
    } finally {
      el.avatarFileInput.value = "";
    }
  });

  el.resetAvatarBtn.addEventListener("click", () => {
    prefs.avatar = null;
    savePrefs();
    renderProfileAvatar();
    el.avatarPicker.classList.add("hidden");
    showToast("Profile picture reset to initials");
  });

  el.themeToggleBtn.addEventListener("click", () => {
    prefs.theme = prefs.theme === "dark" ? "light" : "dark";
    applyTheme();
    savePrefs();
  });

  el.searchToggleBtn.addEventListener("click", () => {
    const isOpen = el.searchBox.classList.toggle("open");
    if (isOpen) {
      el.searchInput.focus();
    } else {
      el.searchInput.value = "";
      searchQuery = "";
      renderMessages(true);
    }
  });

  el.searchInput.addEventListener("input", () => {
    searchQuery = el.searchInput.value.trim().toLowerCase();
    renderMessages(false);
  });

  el.exportBtn.addEventListener("click", exportChat);
  el.clearBtn.addEventListener("click", clearCurrentRoom);
  el.cancelReplyBtn.addEventListener("click", clearReply);
  el.removeAttachmentBtn.addEventListener("click", clearAttachment);

  el.attachBtn.addEventListener("click", () => el.fileInput.click());
  el.fileInput.addEventListener("change", () => {
    const file = el.fileInput.files?.[0];
    if (!file) return;
    const sizeKB = Math.max(1, Math.round(file.size / 1024));
    const sizeLabel = sizeKB >= 1024 ? `${(sizeKB / 1024).toFixed(1)} MB` : `${sizeKB} KB`;

    if (file.type.startsWith("image/") && file.size <= 1.5 * 1024 * 1024) {
      const reader = new FileReader();
      reader.onload = () => {
        pendingAttachment = {
          name: file.name,
          type: file.type,
          sizeLabel,
          dataUrl: reader.result,
        };
        el.attachmentName.textContent = `${file.name} (${sizeLabel})`;
        el.attachmentBanner.classList.remove("hidden");
      };
      reader.readAsDataURL(file);
    } else {
      pendingAttachment = {
        name: file.name,
        type: file.type || "application/octet-stream",
        sizeLabel,
        dataUrl: null,
      };
      el.attachmentName.textContent = `${file.name} (${sizeLabel})`;
      el.attachmentBanner.classList.remove("hidden");
    }
  });

  el.emojiBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    el.emojiPopover.classList.toggle("hidden");
  });

  el.emojiPopover.addEventListener("click", (e) => {
    const item = e.target.closest(".emoji-item");
    if (!item) return;
    insertAtCursor(item.textContent);
    el.emojiPopover.classList.add("hidden");
  });

  document.addEventListener("click", (e) => {
    if (!el.emojiPopover.contains(e.target) && e.target !== el.emojiBtn) {
      el.emojiPopover.classList.add("hidden");
    }
  });

  el.codeBtn.addEventListener("click", () => {
    insertAtCursor("```\ncode here\n```");
  });

  el.messageInput.addEventListener("input", autoResizeInput);
  el.messageInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  });

  el.sendBtn.addEventListener("click", sendMessage);

  el.messagesList.addEventListener("scroll", () => {
    const distFromBottom =
      el.messagesList.scrollHeight - el.messagesList.scrollTop - el.messagesList.clientHeight;
    el.scrollBottomBtn.classList.toggle("hidden", distFromBottom < 120);
  });

  el.scrollBottomBtn.addEventListener("click", () => {
    el.messagesList.scrollTo({ top: el.messagesList.scrollHeight, behavior: "smooth" });
  });

  document.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
      e.preventDefault();
      el.searchBox.classList.add("open");
      el.searchInput.focus();
    }
  });

  // Initialize
  applyTheme();
  renderProfileAvatar();
  updateBlockedBadge();
  connectSSE();
  loadInitialRooms().catch((err) => {
    setConnectionUI(false, 0);
    showToast(`Server error: ${err.message}`);
  });
})();
