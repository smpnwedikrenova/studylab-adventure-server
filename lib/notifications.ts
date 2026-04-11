export function showNotification(message: string, type: "success" | "error" | "info" = "info") {
  // Cek apakah sudah ada notification
  const existingNotif = document.getElementById("toast-notification");
  if (existingNotif) {
    existingNotif.remove();
  }

  const notification = document.createElement("div");
  notification.id = "toast-notification";
  
  const bgColor = 
    type === "success" ? "bg-green-500" :
    type === "error" ? "bg-red-500" : "bg-blue-500";

  notification.innerHTML = `
    <div class="${bgColor} text-white px-6 py-4 rounded-lg shadow-lg fixed bottom-8 right-8 z-50 max-w-sm animate-in slide-in-from-bottom-5 duration-300">
      <p class="font-bold text-sm">${message}</p>
    </div>
  `;

  document.body.appendChild(notification);

  setTimeout(() => {
    notification.remove();
  }, 3000);
}
