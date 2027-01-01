const applications = [
    {
      id: "bambu-printer",
      name: "Bambu Lab P1S",
      shortLabel: "3D",
      description: "Printer status, progress and model preview.",
      status: "Planned",
    },
    {
      id: "filaments",
      name: "Filaments",
      shortLabel: "FI",
      description: "Filament spools at home, ordered and wanted.",
      status: "Live",
    },
    {
      id: "spotify",
      name: "Spotify",
      shortLabel: "SP",
      description: "Music playback and device controls.",
      status: "Live",
    },
    {
      id: "weather",
      name: "Weather",
      shortLabel: "",
      description: "Current weather and local forecast.",
      status: "Live",
    },
    {
      id: "home-assistant",
      name: "Home Assistant",
      shortLabel: "HA",
      description: "Smart-home devices, rooms and automations.",
      status: "Planned",
    },
    {
      id: "project",
      name: "Projects",
      shortLabel: "GH",
      description: "Overview of personal software and hardware projects. Maybe add a GIT connection",
      status: "Planned",
    },
  ];
  
  
  export function getApplicationById(applicationId) {
    return applications.find(
      (application) => application.id === applicationId,
    );
  }
  
  
  export default applications;