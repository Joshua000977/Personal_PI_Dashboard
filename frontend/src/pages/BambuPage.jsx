import { Link } from "react-router-dom";
import { useEffect, useState } from "react";

import useBambuStatus from "../hooks/useBambuStatus";
import "./BambuPage.css";
import BambuPrinterStatus from "../components/bambu/BambuPrinterStatusDetails";
import BambuAMS from "../components/bambu/BambuAMSDetails";
import BambuPrintDetails from "../components/bambu/BambuPrintDetails";
import BambuFans from "../components/bambu/BambuFansDetails";
import BambuControls from "../components/bambu/BambuControls";
import BambuFileDetails from "../components/bambu/BambuFileDetails";
import BambuCamera from "../components/bambu/BambuCamera";

const API_BASE_URL =
  import.meta.env.VITE_API_URL ?? `http://${window.location.hostname}:8000`;

function P1SLightControl() {
  const url = `${API_BASE_URL}/api/home-assistant/p1s-light`;
  const [state, setState] = useState(null);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  
  useEffect(() => {
    let mounted = true;
    let timer;
  
    async function readState() {
      try {
        const response = await fetch(url, {
          cache: "no-store",
          signal: AbortSignal.timeout(7000),
        });
        if (!response.ok) throw new Error("Could not read light state");
  
        const data = await response.json();
        if (mounted) setState(data.state);
      } catch {
        if (mounted) setState("unavailable");
      } finally {
        if (mounted) timer = window.setTimeout(readState, 2000);
      }
    }
  
    readState();
    return () => {
      mounted = false;
      window.clearTimeout(timer);
    };
  }, [url]);
  
  async function switchLight() {
    setSending(true);
    setError("");
  
    try {
      const nextState = state === "on" ? "off" : "on";
      const response = await fetch(`${url}/${nextState}`, { method: "POST" });
      if (!response.ok) throw new Error("Could not switch the P1S light");
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSending(false);
    }
  }
  
  const available = state === "on" || state === "off";
  
  return (
    <section className="bambu-printer-card">
      <div className="bambu-detail">
        <span className="bambu-detail__label">P1S Light</span>
        <button
          type="button"
          onClick={switchLight}
          disabled={sending || !available}
        >
          {sending ? "Sending…" :
            state === "on" ? "Turn off" :
            state === "off" ? "Turn on" :
            state === null ? "Checking…" : "Unavailable"}
        </button>
      </div>
      {error && <p className="bambu-control-error" role="alert">{error}</p>}
    </section>
  );
}

function BambuPage() {
  const {
    status: bambuStatus,
    loading: bambuLoading,
    error: bambuError,
  } = useBambuStatus();

  let connectionText = "Checking";
  let connectionDescription = "Checking the Bambu printer connection...";
  let indicatorState = "checking";

  if (bambuLoading) {                                                            
    connectionText = "Checking";
    connectionDescription = "Checking the Bambu printer connection...";
    indicatorState = "checking";
  } else if (bambuError || !bambuStatus?.available) {
    connectionText = "Unavailable";
    connectionDescription = "The Bambu printer data could not be loaded.";
    indicatorState = "offline";
  } else if (!bambuStatus.online) {
    connectionText = "Offline";
    connectionDescription = "The Bambu Lab P1S is currently offline.";
    indicatorState = "offline";
  } else {
    connectionText = "Online";
    connectionDescription =
      "The Bambu Lab P1S is online and connected through Home Assistant.";
    indicatorState = "online";
  }



  return (
    <main className="bambu-page">
      <Link to="/applications">← Back to applications</Link>

      <header className="bambu-page__header">
        <p className="bambu-page__eyebrow">3D printer</p>

        <h1>Bambu Lab P1S</h1>

        <p>Monitor the current printer connection and print information.</p>
      </header>

      <section className="bambu-connection-card">
        <div className="bambu-connection-card__top">
          <span
            className={`bambu-connection-card__indicator bambu-connection-card__indicator--${indicatorState}`}
          />

          <div>
            <p className="bambu-connection-card__label">Printer connection</p>

            <h2>{connectionText}</h2>
          </div>
        </div>

        <p className="bambu-connection-card__description">
          {connectionDescription}
        </p>
      </section>

      <P1SLightControl/>

      {!bambuLoading &&
        !bambuError &&
        bambuStatus?.available &&
        bambuStatus?.online && (
          <>
            <BambuPrinterStatus printerStatus={bambuStatus} />
            <BambuAMS
              amsDetails={bambuStatus.ams}
              externalSpoolDetails={bambuStatus.external_spool}
            />
            <BambuPrintDetails printerStatus={bambuStatus} />
            <BambuFans fanDetails={bambuStatus.fans} />
            <BambuControls
              controlDetails={bambuStatus.controls}
              chamberLightEnabled={bambuStatus?.lights?.chamber ?? false}
            />
            <BambuFileDetails fileDetails={bambuStatus?.files ?? {}} />
            <BambuCamera cameraDetails={bambuStatus?.camera ?? {}}/>
          </>
        )}
    </main>
  );
}

export default BambuPage;
