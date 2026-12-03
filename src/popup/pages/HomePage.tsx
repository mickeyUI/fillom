import React, { useEffect, useState } from "react";
import { Sparkles, UserCheck, FileText, Briefcase, GraduationCap } from "lucide-react";
import { profileService } from "../../profile/profile.service";
import type { UserProfile } from "../../shared/types";

interface HomePageProps {
  analysing: boolean;
  error: string | null;
  onAnalyseAndAutofill: () => Promise<void>;
  onNavigateProfile: () => void;
}

/**
 * Home screen showing the primary Analyse & Autofill action and profile readiness summary.
 */
export function HomePage({
  analysing,
  error,
  onAnalyseAndAutofill,
  onNavigateProfile,
}: HomePageProps): React.ReactElement {
  const [profile, setProfile] = useState<UserProfile | null>(null);

  useEffect(() => {
    void profileService.getProfile().then(setProfile);
  }, []);

  const completeness = profile
    ? profileService.computeCompleteness(profile)
    : 0;

  return (
    <div className="space-y-4">
      <div className="rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 p-4 text-white space-y-3 shadow-sm">
        <div>
          <h2 className="text-sm font-semibold">Ready to Autofill</h2>
          <p className="text-xs text-indigo-100 mt-0.5">
            Inspect the active webpage, match your saved profile, and review
            every value before filling.
          </p>
        </div>

        <button
          type="button"
          disabled={analysing}
          onClick={onAnalyseAndAutofill}
          className="w-full py-2.5 px-3 rounded-lg bg-white text-indigo-700 font-semibold text-xs flex items-center justify-center gap-2 hover:bg-indigo-50 transition disabled:opacity-60"
        >
          <Sparkles className="w-4 h-4" />
          <span>{analysing ? "Analysing Webpage..." : "Analyse & Autofill"}</span>
        </button>
      </div>

      {error && (
        <div className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-md p-2.5">
          {error}
        </div>
      )}

      <div className="border border-slate-200 rounded-lg p-3 bg-white space-y-2.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800">
            <UserCheck className="w-4 h-4 text-indigo-600" />
            <span>Profile Readiness</span>
          </div>
          <span className="text-xs font-bold text-indigo-600">
            {completeness}%
          </span>
        </div>

        <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
          <div
            className="h-full bg-indigo-600 transition-all"
            style={{ width: `${completeness}%` }}
          />
        </div>

        {profile && (
          <div className="grid grid-cols-3 gap-2 pt-1 text-center">
            <div className="rounded bg-slate-50 p-2 border border-slate-100">
              <GraduationCap className="w-3.5 h-3.5 mx-auto text-slate-500" />
              <div className="text-xs font-bold text-slate-800 mt-0.5">
                {profile.education.length}
              </div>
              <div className="text-[10px] text-slate-500">Education</div>
            </div>
            <div className="rounded bg-slate-50 p-2 border border-slate-100">
              <Briefcase className="w-3.5 h-3.5 mx-auto text-slate-500" />
              <div className="text-xs font-bold text-slate-800 mt-0.5">
                {profile.experience.length}
              </div>
              <div className="text-[10px] text-slate-500">Experience</div>
            </div>
            <div className="rounded bg-slate-50 p-2 border border-slate-100">
              <FileText className="w-3.5 h-3.5 mx-auto text-slate-500" />
              <div className="text-xs font-bold text-slate-800 mt-0.5">
                {profile.documents.length}
              </div>
              <div className="text-[10px] text-slate-500">Documents</div>
            </div>
          </div>
        )}

        {completeness < 50 && (
          <button
            type="button"
            onClick={onNavigateProfile}
            className="w-full text-xs text-indigo-600 font-medium hover:underline pt-1"
          >
            Complete your profile or import a CV →
          </button>
        )}
      </div>
    </div>
  );
}
