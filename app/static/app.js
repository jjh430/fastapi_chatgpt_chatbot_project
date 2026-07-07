// app/static/app.js
// ------------------------------------------------------------
// 챗봇 화면의 동작을 담당하는 JavaScript 파일입니다.
// 사용자의 입력을 FastAPI /api/chat 엔드포인트로 전송하고 응답을 화면에 출력합니다.
// ------------------------------------------------------------

// 챗봇 열기 버튼 요소를 가져옵니다.
const chatIcon = document.getElementById("chatIcon");

// 챗봇 모달 요소를 가져옵니다.
const chatModal = document.getElementById("chatModal");

// 챗봇 닫기 버튼 요소를 가져옵니다.
const closeChat = document.getElementById("closeChat");

// 메시지 목록이 표시될 영역을 가져옵니다.
const chatMessages = document.getElementById("chatMessages");

// 메시지 입력 폼 요소를 가져옵니다.
const chatForm = document.getElementById("chatForm");

// 사용자가 질문을 입력하는 input 요소를 가져옵니다.
const messageInput = document.getElementById("messageInput");

// 설정(톱니바퀴) 버튼과 설정 패널 관련 요소를 가져옵니다.
const settingsToggle = document.getElementById("settingsToggle");
const settingsPanel = document.getElementById("settingsPanel");
const systemInstructionInput = document.getElementById("systemInstructionInput");
const modelInput = document.getElementById("modelInput");
const temperatureInput = document.getElementById("temperatureInput");
const topPInput = document.getElementById("topPInput");
const maxOutputTokensInput = document.getElementById("maxOutputTokensInput");
const saveSystemInstruction = document.getElementById("saveSystemInstruction");
const resetSystemInstruction = document.getElementById("resetSystemInstruction");
const settingsSavedNotice = document.getElementById("settingsSavedNotice");
const clearHistory = document.getElementById("clearHistory");

// 설정값을 브라우저에 저장할 때 사용하는 localStorage 키 목록입니다.
// 각 항목은 { 저장 키, 관련 input 요소 }로 구성됩니다.
const SETTINGS_FIELDS = [
    { key: "chatbot.systemInstruction", input: systemInstructionInput },
    { key: "chatbot.model", input: modelInput },
    { key: "chatbot.temperature", input: temperatureInput },
    { key: "chatbot.topP", input: topPInput },
    { key: "chatbot.maxOutputTokens", input: maxOutputTokensInput },
];

// 페이지를 새로 열어도 이전에 저장한 설정값을 이어서 사용하도록 불러옵니다.
SETTINGS_FIELDS.forEach(({ key, input }) => {
    input.value = localStorage.getItem(key) || "";
});

// 설정 버튼을 클릭하면 설정 패널을 열고 닫습니다.
settingsToggle.addEventListener("click", () => {
    settingsPanel.classList.toggle("hidden");
    settingsSavedNotice.classList.add("hidden");
});

// 저장 버튼을 클릭하면 입력한 모든 설정값을 브라우저에 저장합니다.
saveSystemInstruction.addEventListener("click", () => {
    SETTINGS_FIELDS.forEach(({ key, input }) => {
        const value = input.value.trim();

        if (value) {
            localStorage.setItem(key, value);
        } else {
            localStorage.removeItem(key);
        }
    });

    // 저장되었다는 안내 문구를 잠깐 보여줍니다.
    settingsSavedNotice.classList.remove("hidden");
});

// 초기화 버튼을 클릭하면 저장된 모든 설정값을 지우고 서버 기본값을 다시 사용합니다.
resetSystemInstruction.addEventListener("click", () => {
    SETTINGS_FIELDS.forEach(({ key, input }) => {
        input.value = "";
        localStorage.removeItem(key);
    });
    settingsSavedNotice.classList.add("hidden");
});

// localStorage에 저장된 설정값들을 /api/chat 요청 본문에 담을 형태로 변환합니다.
// 값이 비어 있거나 숫자로 변환할 수 없으면 해당 항목은 null로 보내 서버 기본값을 사용하게 합니다.
function buildChatSettingsPayload() {
    const model = localStorage.getItem("chatbot.model");
    const temperature = parseFloat(localStorage.getItem("chatbot.temperature"));
    const topP = parseFloat(localStorage.getItem("chatbot.topP"));
    const maxOutputTokens = parseInt(localStorage.getItem("chatbot.maxOutputTokens"), 10);

    return {
        system_instruction: localStorage.getItem("chatbot.systemInstruction") || null,
        model: model || null,
        temperature: Number.isNaN(temperature) ? null : temperature,
        top_p: Number.isNaN(topP) ? null : topP,
        max_output_tokens: Number.isNaN(maxOutputTokens) ? null : maxOutputTokens,
    };
}

// 대화 기록을 브라우저에 저장할 때 사용하는 localStorage 키입니다.
const HISTORY_STORAGE_KEY = "chatbot.history";

// 서버로 보내는 문맥 크기와 토큰 사용량을 제한하기 위해 최근 메시지만 유지합니다.
// 사용자 메시지와 챗봇 답변을 합쳐서 센 개수입니다.
const MAX_HISTORY_MESSAGES = 20;

// 이전 대화 내역을 저장하는 배열입니다.
// 서버에 함께 전달하면 문맥을 이어서 답변할 수 있습니다.
// 페이지를 새로 열어도 이어서 대화할 수 있도록 localStorage에 저장된 값으로 초기화합니다.
const history = loadPersistedHistory();

// localStorage에 저장된 대화 기록을 읽어옵니다. 저장된 값이 없거나 형식이 올바르지 않으면 빈 배열을 반환합니다.
function loadPersistedHistory() {
    try {
        const saved = JSON.parse(localStorage.getItem(HISTORY_STORAGE_KEY));
        const parsed = Array.isArray(saved) ? saved : [];

        // 예전에 저장된 기록이 현재 제한보다 많으면 최근 항목만 남깁니다.
        return parsed.slice(-MAX_HISTORY_MESSAGES);
    } catch (error) {
        return [];
    }
}

// 현재 대화 기록을 최근 MAX_HISTORY_MESSAGES개로 제한한 뒤 localStorage에 저장합니다.
function persistHistory() {
    // 오래된 메시지부터 잘라내어 배열 자체를 최근 기록만 남도록 유지합니다.
    if (history.length > MAX_HISTORY_MESSAGES) {
        history.splice(0, history.length - MAX_HISTORY_MESSAGES);
    }

    localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(history));
}

// 챗봇 버튼을 클릭하면 모달의 hidden 클래스를 제거하여 화면에 표시합니다.
chatIcon.addEventListener("click", () => {
    chatModal.classList.remove("hidden");
    messageInput.focus();
});

// 닫기 버튼을 클릭하면 모달에 hidden 클래스를 추가하여 화면에서 숨깁니다.
closeChat.addEventListener("click", () => {
    chatModal.classList.add("hidden");
});

// 화면에 메시지 말풍선을 추가하는 함수입니다.
function addMessage(role, content) {
    // div 요소를 새로 생성합니다.
    const messageElement = document.createElement("div");

    // role에 따라 user 또는 assistant 스타일이 적용되도록 클래스를 지정합니다.
    messageElement.className = `message ${role}`;

    // textContent를 사용하여 사용자가 입력한 HTML이 실행되지 않도록 안전하게 출력합니다.
    messageElement.textContent = content;

    // 생성한 메시지 요소를 메시지 목록 영역에 추가합니다.
    chatMessages.appendChild(messageElement);

    // 새 메시지가 추가되면 스크롤을 가장 아래로 이동합니다.
    chatMessages.scrollTop = chatMessages.scrollHeight;
}

// localStorage에서 불러온 이전 대화 내역을 화면에 그대로 복원합니다.
history.forEach((item) => addMessage(item.role, item.content));

// 휴지통 버튼을 클릭하면 대화 기록을 화면과 localStorage에서 모두 지웁니다.
clearHistory.addEventListener("click", () => {
    history.length = 0;
    chatMessages.innerHTML = "";
    localStorage.removeItem(HISTORY_STORAGE_KEY);
});

// 메시지 전송 폼이 제출될 때 실행되는 이벤트입니다.
chatForm.addEventListener("submit", async (event) => {
    // form의 기본 동작인 페이지 새로고침을 막습니다.
    event.preventDefault();

    // 입력값 앞뒤 공백을 제거합니다.
    const message = messageInput.value.trim();

    // 빈 문자열이면 서버로 전송하지 않습니다.
    if (!message) {
        return;
    }

    // 사용자 메시지를 화면에 먼저 출력합니다.
    addMessage("user", message);

    // 대화 기록에도 사용자 메시지를 저장하고, 새로고침해도 이어서 대화할 수 있도록 저장합니다.
    history.push({ role: "user", content: message });
    persistHistory();

    // 입력창을 비워 다음 질문을 입력할 수 있게 합니다.
    messageInput.value = "";

    // 응답 대기 중임을 사용자에게 알려줍니다.
    addMessage("assistant", "답변을 생성하는 중입니다...");

    // 방금 추가한 대기 메시지 요소를 기억합니다.
    const loadingMessage = chatMessages.lastElementChild;

    // try 블록에서 서버 API를 호출합니다.
    try {
        // FastAPI의 /api/chat 엔드포인트에 POST 요청을 보냅니다.
        const response = await fetch("/api/chat", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
            },
            body: JSON.stringify({
                message: message,
                history: history.slice(0, -1),
                ...buildChatSettingsPayload(),
            }),
        });

        // HTTP 응답이 실패 상태이면 오류를 발생시킵니다.
        if (!response.ok) {
            throw new Error(`서버 오류: ${response.status}`);
        }

        // 서버에서 받은 JSON 응답을 파싱합니다.
        const data = await response.json();

        // 대기 메시지 내용을 실제 답변으로 교체합니다.
        loadingMessage.textContent = data.reply;

        // 대화 기록에도 챗봇 답변을 저장하고 localStorage에 다시 저장합니다.
        history.push({ role: "assistant", content: data.reply });
        persistHistory();
    } catch (error) {
        // 오류가 발생하면 화면에 오류 안내를 표시합니다.
        loadingMessage.textContent = `오류가 발생했습니다. ${error.message}`;
    }
});
