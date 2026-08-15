document.getElementById("run")?.addEventListener("click", async () => {
  const token = document.getElementById("token").value;
  const response = await fetch("/api/admin/secret", {
    headers: { Authorization: `Bearer ${token}` },
  });
  document.getElementById("out").style.display = "block";
  document.getElementById("outtext").textContent = await response.text();
});
