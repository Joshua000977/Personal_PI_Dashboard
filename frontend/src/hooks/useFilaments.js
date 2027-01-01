import { useCallback, useEffect, useState } from "react";

import { API_BASE_URL } from "../config";

const API_URL = `${API_BASE_URL}/api/filaments`;

async function sendRequest(url, method, body) {
  const response = await fetch(url, {
    method,
    headers: { "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });

  if (response.status === 422) {
    throw new Error("Please check the values, one of them is not valid.");
  }

  if (!response.ok) {
    throw new Error(`Backend returned status ${response.status}`);
  }

  return response.json();
}

function useFilaments() {
  const [filaments, setFilaments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadFilaments = useCallback(async () => {
    try {
      const data = await sendRequest(API_URL, "GET");

      setFilaments(data.filaments);
      setError("");
    } catch (requestError) {
      console.error("Could not load filaments:", requestError);
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadFilaments();
  }, [loadFilaments]);

  async function addFilament(filament) {
    await sendRequest(API_URL, "POST", filament);
    await loadFilaments();
  }

  async function scanBarcode(barcode) {
    return sendRequest(`${API_URL}/scan`, "POST", { barcode });
  }

  async function markAsArrived(id, barcode) {
    await sendRequest(`${API_URL}/${id}/arrived`, "POST", { barcode });
    await loadFilaments();
  }

  async function scanTag(tag) {
    return sendRequest(`${API_URL}/scan-tag`, "POST", tag);
  }

  async function linkTag(id, tag) {
    await sendRequest(`${API_URL}/${id}/tag`, "POST", tag);
    await loadFilaments();
  }

  async function updateFilament(id, changes) {
    await sendRequest(`${API_URL}/${id}`, "PATCH", changes);
    await loadFilaments();
  }

  async function deleteFilament(id) {
    await sendRequest(`${API_URL}/${id}`, "DELETE");
    await loadFilaments();
  }

  return {
    filaments,
    loading,
    error,
    addFilament,
    scanBarcode,
    markAsArrived,
    scanTag,
    linkTag,
    updateFilament,
    deleteFilament,
  };
}

export default useFilaments;
