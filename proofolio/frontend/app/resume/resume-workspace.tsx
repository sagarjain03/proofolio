"use client";

import { useState } from "react";
import { ClaimsPanel } from "./claims-panel";
import { GithubPanel } from "./github-panel";
import { ResumeUploader } from "./resume-uploader";

// Links the uploader and the claims panel: a new upload reloads the saved claims.
export function ResumeWorkspace() {
  const [version, setVersion] = useState(0);
  return (
    <>
      <ResumeUploader onUploaded={() => setVersion((v) => v + 1)} />
      <ClaimsPanel version={version} />
      <GithubPanel />
    </>
  );
}
