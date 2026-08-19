export const sendAdminChatMessage = async (message) => {
  const chatbotApiUrl = String(import.meta.env.VITE_CHATBOT_API_URL || "").replace(
    /\/$/,
    "",
  );
  if (!chatbotApiUrl) {
    throw new Error("Chatbot API URL is not configured");
  }

  const token = localStorage.getItem("token");
  const response = await fetch(`${chatbotApiUrl}/chat`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify({ message }),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data?.detail || "Failed to reach chatbot service");
  }
  return data;
};