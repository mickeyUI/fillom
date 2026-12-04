import React, { useEffect, useState } from "react";
import { Plus, Trash2, Save, Edit3, Check, X } from "lucide-react";
import { profileService } from "../profile.service";
import { learnedMappingsRepository } from "../../database/learned-mappings.repository";
import type { LearnedMappingRow } from "../../database/db";
import { CVImportPanel } from "../components/CVImportModal";
import { DocumentsPage } from "../../popup/pages/DocumentsPage";
import type {
  Certification,
  Education,
  Experience,
  PersonalInfo,
  Project,
  Skill,
  SkillCategory,
  UserProfile,
} from "../../shared/types";
import { createId } from "../../shared/utils/id";

type ProfileSection =
  | "personal"
  | "education"
  | "skills"
  | "experience"
  | "projects"
  | "certifications"
  | "documents"
  | "saved";

const SKILL_CATEGORIES: SkillCategory[] = [
  "programming",
  "framework",
  "database",
  "tool",
  "technical",
  "soft",
];

/**
 * Profile management page supporting CRUD for personal details, education,
 * skills, work experience, projects, and certifications.
 */
export function ProfilePage(): React.ReactElement {
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [activeSection, setActiveSection] =
    useState<ProfileSection>("personal");
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const [personalForm, setPersonalForm] = useState<PersonalInfo>({
    fullName: "",
    email: "",
    phone: "",
    country: "",
  });

  // Inline add/edit states
  const [eduDraft, setEduDraft] = useState<Education | null>(null);
  const [expDraft, setExpDraft] = useState<Experience | null>(null);
  const [projDraft, setProjDraft] = useState<Project | null>(null);
  const [projTechText, setProjTechText] = useState("");
  const [certDraft, setCertDraft] = useState<Certification | null>(null);
  const [newSkillName, setNewSkillName] = useState("");
  const [newSkillCategory, setNewSkillCategory] =
    useState<SkillCategory>("programming");
  const [savedMappings, setSavedMappings] = useState<LearnedMappingRow[]>([]);
  const [editingMappingId, setEditingMappingId] = useState<string | null>(null);
  const [editingMappingValue, setEditingMappingValue] = useState("");

  /**
   * Loads the active user profile and saved field mappings from IndexedDB.
   */
  async function loadProfile(): Promise<void> {
    const [loaded, mappings] = await Promise.all([
      profileService.getProfile(),
      learnedMappingsRepository.getAll().catch(() => [] as LearnedMappingRow[]),
    ]);
    setProfile(loaded);
    setPersonalForm(loaded.personal);
    setSavedMappings(mappings);
  }

  useEffect(() => {
    void loadProfile();
  }, []);

  /**
   * Displays a temporary confirmation banner after saving or deleting a record.
   */
  function flashStatus(msg: string): void {
    setStatusMessage(msg);
    window.setTimeout(() => setStatusMessage(null), 2500);
  }

  /**
   * Persists personal information edits to IndexedDB.
   */
  async function handleSavePersonal(e: React.FormEvent): Promise<void> {
    e.preventDefault();
    await profileService.savePersonal(personalForm);
    await loadProfile();
    flashStatus("Personal information saved.");
  }

  /**
   * Saves the active education draft and reloads the profile.
   */
  async function handleSaveEducation(e: React.FormEvent): Promise<void> {
    e.preventDefault();
    if (!eduDraft) return;
    await profileService.saveEducation(eduDraft);
    setEduDraft(null);
    await loadProfile();
    flashStatus("Education saved.");
  }

  /**
   * Adds a new skill to the profile.
   */
  async function handleAddSkill(e: React.FormEvent): Promise<void> {
    e.preventDefault();
    const trimmed = newSkillName.trim();
    if (!trimmed) return;
    const skill: Skill = {
      id: createId("skill"),
      name: trimmed,
      category: newSkillCategory,
    };
    await profileService.saveSkill(skill);
    setNewSkillName("");
    await loadProfile();
    flashStatus("Skill added.");
  }

  /**
   * Saves the active experience draft and reloads the profile.
   */
  async function handleSaveExperience(e: React.FormEvent): Promise<void> {
    e.preventDefault();
    if (!expDraft) return;
    await profileService.saveExperience(expDraft);
    setExpDraft(null);
    await loadProfile();
    flashStatus("Experience saved.");
  }

  /**
   * Saves the active project draft with comma-separated technologies parsed into an array.
   */
  async function handleSaveProject(e: React.FormEvent): Promise<void> {
    e.preventDefault();
    if (!projDraft) return;
    const technologies = projTechText
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean);
    await profileService.saveProject({ ...projDraft, technologies });
    setProjDraft(null);
    setProjTechText("");
    await loadProfile();
    flashStatus("Project saved.");
  }

  /**
   * Saves the active certification draft and reloads the profile.
   */
  async function handleSaveCertification(e: React.FormEvent): Promise<void> {
    e.preventDefault();
    if (!certDraft) return;
    await profileService.saveCertification(certDraft);
    setCertDraft(null);
    await loadProfile();
    flashStatus("Certification saved.");
  }

  if (!profile) {
    return (
      <div className="text-xs text-slate-500 py-8 text-center">
        Loading profile...
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <CVImportPanel
        existingProfile={profile}
        onImported={async () => {
          await loadProfile();
          flashStatus("CV data imported into profile.");
        }}
      />

      {statusMessage && (
        <div className="text-xs bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-md px-3 py-2 flex items-center gap-1.5">
          <Check className="w-3.5 h-3.5" />
          <span>{statusMessage}</span>
        </div>
      )}

      <div className="flex flex-wrap gap-1 border-b border-slate-200 pb-2">
        {(
          [
            ["personal", "Personal"],
            ["education", `Edu (${profile.education.length})`],
            ["skills", `Skills (${profile.skills.length})`],
            ["experience", `Exp (${profile.experience.length})`],
            ["projects", `Proj (${profile.projects.length})`],
            ["certifications", `Certs (${profile.certifications.length})`],
            ["documents", `Docs (${profile.documents.length})`],
            ["saved", `Saved (${savedMappings.length})`],
          ] as [ProfileSection, string][]
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setActiveSection(key)}
            className={`px-2.5 py-1 rounded text-xs font-medium transition ${
              activeSection === key
                ? "bg-indigo-600 text-white"
                : "bg-slate-100 text-slate-600 hover:bg-slate-200"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {activeSection === "personal" && (
        <form onSubmit={handleSavePersonal} className="space-y-2.5">
          <div className="grid grid-cols-1 gap-2">
            {(
              [
                ["fullName", "Full Name", "text", true],
                ["email", "Email", "email", true],
                ["phoneCountryCode", "Phone Country Code (e.g. +254)", "text", false],
                ["phone", "Phone", "tel", true],
                ["country", "Country", "text", true],
                ["address", "Address", "text", false],
                ["dateOfBirth", "Date of Birth", "date", false],
                ["linkedin", "LinkedIn URL", "url", false],
                ["github", "GitHub URL", "url", false],
                ["portfolio", "Portfolio URL", "url", false],
              ] as [keyof PersonalInfo, string, string, boolean][]
            ).map(([field, label, type, required]) => (
              <label key={field} className="block">
                <span className="text-[11px] font-medium text-slate-600">
                  {label}
                  {required ? " *" : ""}
                </span>
                <input
                  type={type}
                  required={required}
                  value={personalForm[field] ?? ""}
                  onChange={(e) =>
                    setPersonalForm((prev) => ({
                      ...prev,
                      [field]: e.target.value,
                    }))
                  }
                  className="mt-0.5 w-full rounded border border-slate-300 px-2.5 py-1.5 text-xs focus:border-indigo-500 focus:outline-none"
                />
              </label>
            ))}
          </div>
          <button
            type="submit"
            className="w-full flex items-center justify-center gap-1.5 bg-indigo-600 text-white text-xs font-medium py-2 rounded-md hover:bg-indigo-700 transition"
          >
            <Save className="w-3.5 h-3.5" />
            Save Personal Info
          </button>
        </form>
      )}

      {activeSection === "education" && (
        <div className="space-y-2.5">
          <button
            type="button"
            onClick={() =>
              setEduDraft({
                id: createId("edu"),
                institution: "",
                degree: "",
                field: "",
              })
            }
            className="flex items-center gap-1 text-xs font-medium text-indigo-600 hover:text-indigo-800"
          >
            <Plus className="w-3.5 h-3.5" /> Add Education
          </button>

          {eduDraft && (
            <form
              onSubmit={handleSaveEducation}
              className="border border-indigo-200 bg-indigo-50/40 rounded-md p-2.5 space-y-2"
            >
              <input
                type="text"
                required
                placeholder="Institution *"
                value={eduDraft.institution}
                onChange={(e) =>
                  setEduDraft({ ...eduDraft, institution: e.target.value })
                }
                className="w-full rounded border border-slate-300 px-2 py-1 text-xs"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  required
                  placeholder="Degree *"
                  value={eduDraft.degree}
                  onChange={(e) =>
                    setEduDraft({ ...eduDraft, degree: e.target.value })
                  }
                  className="rounded border border-slate-300 px-2 py-1 text-xs"
                />
                <input
                  type="text"
                  required
                  placeholder="Field of Study *"
                  value={eduDraft.field}
                  onChange={(e) =>
                    setEduDraft({ ...eduDraft, field: e.target.value })
                  }
                  className="rounded border border-slate-300 px-2 py-1 text-xs"
                />
              </div>
              <div className="grid grid-cols-3 gap-2">
                <input
                  type="text"
                  placeholder="Start (e.g. 2020)"
                  value={eduDraft.startDate ?? ""}
                  onChange={(e) =>
                    setEduDraft({ ...eduDraft, startDate: e.target.value })
                  }
                  className="rounded border border-slate-300 px-2 py-1 text-xs"
                />
                <input
                  type="text"
                  placeholder="End (e.g. 2024)"
                  value={eduDraft.endDate ?? ""}
                  onChange={(e) =>
                    setEduDraft({ ...eduDraft, endDate: e.target.value })
                  }
                  className="rounded border border-slate-300 px-2 py-1 text-xs"
                />
                <input
                  type="text"
                  placeholder="GPA"
                  value={eduDraft.gpa ?? ""}
                  onChange={(e) =>
                    setEduDraft({ ...eduDraft, gpa: e.target.value })
                  }
                  className="rounded border border-slate-300 px-2 py-1 text-xs"
                />
              </div>
              <div className="flex gap-2 justify-end">
                <button
                  type="button"
                  onClick={() => setEduDraft(null)}
                  className="px-2.5 py-1 text-xs text-slate-600 hover:bg-slate-200 rounded"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-3 py-1 text-xs bg-indigo-600 text-white rounded hover:bg-indigo-700"
                >
                  Save
                </button>
              </div>
            </form>
          )}

          {profile.education.map((edu) => (
            <div
              key={edu.id}
              className="border border-slate-200 rounded-md p-2.5 flex justify-between items-start gap-2"
            >
              <div className="text-xs">
                <div className="font-semibold text-slate-800">
                  {edu.degree} in {edu.field}
                </div>
                <div className="text-slate-600">{edu.institution}</div>
                <div className="text-[11px] text-slate-400">
                  {[edu.startDate, edu.endDate].filter(Boolean).join(" – ")}
                  {edu.gpa ? ` · GPA: ${edu.gpa}` : ""}
                </div>
              </div>
              <div className="flex gap-1">
                <button
                  type="button"
                  onClick={() => setEduDraft(edu)}
                  className="p-1 text-slate-400 hover:text-indigo-600"
                  title="Edit"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await profileService.removeEducation(edu.id);
                    await loadProfile();
                    flashStatus("Education deleted.");
                  }}
                  className="p-1 text-slate-400 hover:text-rose-600"
                  title="Delete"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {activeSection === "skills" && (
        <div className="space-y-3">
          <form onSubmit={handleAddSkill} className="flex gap-1.5">
            <input
              type="text"
              placeholder="Skill name (e.g. TypeScript)"
              value={newSkillName}
              onChange={(e) => setNewSkillName(e.target.value)}
              className="flex-1 rounded border border-slate-300 px-2 py-1 text-xs"
            />
            <select
              value={newSkillCategory}
              onChange={(e) =>
                setNewSkillCategory(e.target.value as SkillCategory)
              }
              className="rounded border border-slate-300 px-2 py-1 text-xs bg-white"
            >
              {SKILL_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
            <button
              type="submit"
              className="px-2.5 py-1 bg-indigo-600 text-white rounded text-xs font-medium hover:bg-indigo-700"
            >
              Add
            </button>
          </form>

          <div className="flex flex-wrap gap-1.5">
            {profile.skills.map((skill) => (
              <span
                key={skill.id}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-slate-100 text-slate-700 text-xs border border-slate-200"
              >
                <span>{skill.name}</span>
                <span className="text-[10px] text-slate-400">
                  ({skill.category})
                </span>
                <button
                  type="button"
                  onClick={async () => {
                    await profileService.removeSkill(skill.id);
                    await loadProfile();
                  }}
                  className="text-slate-400 hover:text-rose-600"
                  title="Remove skill"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            ))}
          </div>
        </div>
      )}

      {activeSection === "experience" && (
        <div className="space-y-2.5">
          <button
            type="button"
            onClick={() =>
              setExpDraft({
                id: createId("exp"),
                organization: "",
                position: "",
                description: "",
              })
            }
            className="flex items-center gap-1 text-xs font-medium text-indigo-600 hover:text-indigo-800"
          >
            <Plus className="w-3.5 h-3.5" /> Add Experience
          </button>

          {expDraft && (
            <form
              onSubmit={handleSaveExperience}
              className="border border-indigo-200 bg-indigo-50/40 rounded-md p-2.5 space-y-2"
            >
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  required
                  placeholder="Organization *"
                  value={expDraft.organization}
                  onChange={(e) =>
                    setExpDraft({ ...expDraft, organization: e.target.value })
                  }
                  className="rounded border border-slate-300 px-2 py-1 text-xs"
                />
                <input
                  type="text"
                  required
                  placeholder="Position *"
                  value={expDraft.position}
                  onChange={(e) =>
                    setExpDraft({ ...expDraft, position: e.target.value })
                  }
                  className="rounded border border-slate-300 px-2 py-1 text-xs"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  placeholder="Start Date"
                  value={expDraft.startDate ?? ""}
                  onChange={(e) =>
                    setExpDraft({ ...expDraft, startDate: e.target.value })
                  }
                  className="rounded border border-slate-300 px-2 py-1 text-xs"
                />
                <input
                  type="text"
                  placeholder="End Date"
                  value={expDraft.endDate ?? ""}
                  onChange={(e) =>
                    setExpDraft({ ...expDraft, endDate: e.target.value })
                  }
                  className="rounded border border-slate-300 px-2 py-1 text-xs"
                />
              </div>
              <textarea
                required
                rows={3}
                placeholder="Responsibilities & achievements *"
                value={expDraft.description}
                onChange={(e) =>
                  setExpDraft({ ...expDraft, description: e.target.value })
                }
                className="w-full rounded border border-slate-300 px-2 py-1 text-xs"
              />
              <div className="flex gap-2 justify-end">
                <button
                  type="button"
                  onClick={() => setExpDraft(null)}
                  className="px-2.5 py-1 text-xs text-slate-600 hover:bg-slate-200 rounded"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-3 py-1 text-xs bg-indigo-600 text-white rounded hover:bg-indigo-700"
                >
                  Save
                </button>
              </div>
            </form>
          )}

          {profile.experience.map((exp) => (
            <div
              key={exp.id}
              className="border border-slate-200 rounded-md p-2.5 flex justify-between items-start gap-2"
            >
              <div className="text-xs">
                <div className="font-semibold text-slate-800">
                  {exp.position} · {exp.organization}
                </div>
                <div className="text-[11px] text-slate-400">
                  {[exp.startDate, exp.endDate].filter(Boolean).join(" – ")}
                </div>
                <p className="text-slate-600 mt-1 whitespace-pre-line">
                  {exp.description}
                </p>
              </div>
              <div className="flex gap-1">
                <button
                  type="button"
                  onClick={() => setExpDraft(exp)}
                  className="p-1 text-slate-400 hover:text-indigo-600"
                  title="Edit"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await profileService.removeExperience(exp.id);
                    await loadProfile();
                    flashStatus("Experience deleted.");
                  }}
                  className="p-1 text-slate-400 hover:text-rose-600"
                  title="Delete"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {activeSection === "projects" && (
        <div className="space-y-2.5">
          <button
            type="button"
            onClick={() => {
              setProjDraft({
                id: createId("proj"),
                name: "",
                description: "",
                technologies: [],
              });
              setProjTechText("");
            }}
            className="flex items-center gap-1 text-xs font-medium text-indigo-600 hover:text-indigo-800"
          >
            <Plus className="w-3.5 h-3.5" /> Add Project
          </button>

          {projDraft && (
            <form
              onSubmit={handleSaveProject}
              className="border border-indigo-200 bg-indigo-50/40 rounded-md p-2.5 space-y-2"
            >
              <input
                type="text"
                required
                placeholder="Project Name *"
                value={projDraft.name}
                onChange={(e) =>
                  setProjDraft({ ...projDraft, name: e.target.value })
                }
                className="w-full rounded border border-slate-300 px-2 py-1 text-xs"
              />
              <input
                type="text"
                placeholder="Technologies (comma-separated)"
                value={projTechText}
                onChange={(e) => setProjTechText(e.target.value)}
                className="w-full rounded border border-slate-300 px-2 py-1 text-xs"
              />
              <input
                type="url"
                placeholder="Project URL"
                value={projDraft.url ?? ""}
                onChange={(e) =>
                  setProjDraft({ ...projDraft, url: e.target.value })
                }
                className="w-full rounded border border-slate-300 px-2 py-1 text-xs"
              />
              <textarea
                required
                rows={2}
                placeholder="Description *"
                value={projDraft.description}
                onChange={(e) =>
                  setProjDraft({ ...projDraft, description: e.target.value })
                }
                className="w-full rounded border border-slate-300 px-2 py-1 text-xs"
              />
              <div className="flex gap-2 justify-end">
                <button
                  type="button"
                  onClick={() => setProjDraft(null)}
                  className="px-2.5 py-1 text-xs text-slate-600 hover:bg-slate-200 rounded"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-3 py-1 text-xs bg-indigo-600 text-white rounded hover:bg-indigo-700"
                >
                  Save
                </button>
              </div>
            </form>
          )}

          {profile.projects.map((proj) => (
            <div
              key={proj.id}
              className="border border-slate-200 rounded-md p-2.5 flex justify-between items-start gap-2"
            >
              <div className="text-xs">
                <div className="font-semibold text-slate-800">{proj.name}</div>
                {proj.technologies.length > 0 && (
                  <div className="text-[11px] text-indigo-600">
                    {proj.technologies.join(", ")}
                  </div>
                )}
                <p className="text-slate-600 mt-1">{proj.description}</p>
              </div>
              <div className="flex gap-1">
                <button
                  type="button"
                  onClick={() => {
                    setProjDraft(proj);
                    setProjTechText(proj.technologies.join(", "));
                  }}
                  className="p-1 text-slate-400 hover:text-indigo-600"
                  title="Edit"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await profileService.removeProject(proj.id);
                    await loadProfile();
                    flashStatus("Project deleted.");
                  }}
                  className="p-1 text-slate-400 hover:text-rose-600"
                  title="Delete"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {activeSection === "certifications" && (
        <div className="space-y-2.5">
          <button
            type="button"
            onClick={() =>
              setCertDraft({
                id: createId("cert"),
                name: "",
              })
            }
            className="flex items-center gap-1 text-xs font-medium text-indigo-600 hover:text-indigo-800"
          >
            <Plus className="w-3.5 h-3.5" /> Add Certification
          </button>

          {certDraft && (
            <form
              onSubmit={handleSaveCertification}
              className="border border-indigo-200 bg-indigo-50/40 rounded-md p-2.5 space-y-2"
            >
              <input
                type="text"
                required
                placeholder="Certification Name *"
                value={certDraft.name}
                onChange={(e) =>
                  setCertDraft({ ...certDraft, name: e.target.value })
                }
                className="w-full rounded border border-slate-300 px-2 py-1 text-xs"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  placeholder="Issuer"
                  value={certDraft.issuer ?? ""}
                  onChange={(e) =>
                    setCertDraft({ ...certDraft, issuer: e.target.value })
                  }
                  className="rounded border border-slate-300 px-2 py-1 text-xs"
                />
                <input
                  type="text"
                  placeholder="Issue Date"
                  value={certDraft.issueDate ?? ""}
                  onChange={(e) =>
                    setCertDraft({ ...certDraft, issueDate: e.target.value })
                  }
                  className="rounded border border-slate-300 px-2 py-1 text-xs"
                />
              </div>
              <div className="flex gap-2 justify-end">
                <button
                  type="button"
                  onClick={() => setCertDraft(null)}
                  className="px-2.5 py-1 text-xs text-slate-600 hover:bg-slate-200 rounded"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-3 py-1 text-xs bg-indigo-600 text-white rounded hover:bg-indigo-700"
                >
                  Save
                </button>
              </div>
            </form>
          )}

          {profile.certifications.map((cert) => (
            <div
              key={cert.id}
              className="border border-slate-200 rounded-md p-2.5 flex justify-between items-start gap-2"
            >
              <div className="text-xs">
                <div className="font-semibold text-slate-800">{cert.name}</div>
                <div className="text-[11px] text-slate-500">
                  {[cert.issuer, cert.issueDate].filter(Boolean).join(" · ")}
                </div>
              </div>
              <div className="flex gap-1">
                <button
                  type="button"
                  onClick={() => setCertDraft(cert)}
                  className="p-1 text-slate-400 hover:text-indigo-600"
                  title="Edit"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await profileService.removeCertification(cert.id);
                    await loadProfile();
                    flashStatus("Certification deleted.");
                  }}
                  className="p-1 text-slate-400 hover:text-rose-600"
                  title="Delete"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {activeSection === "documents" && <DocumentsPage />}

      {activeSection === "saved" && (
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <p className="text-[11px] text-slate-500">
              Values saved from forms via &ldquo;Save to Profile&rdquo; or manual fills.
            </p>
            {savedMappings.length > 0 && (
              <button
                type="button"
                onClick={async () => {
                  await learnedMappingsRepository.clearAll();
                  await loadProfile();
                  flashStatus("Cleared all saved field values.");
                }}
                className="text-[11px] text-rose-600 hover:underline shrink-0"
              >
                Clear all
              </button>
            )}
          </div>

          {savedMappings.length === 0 ? (
            <div className="text-xs text-slate-500 border border-dashed border-slate-200 rounded-md p-4 text-center">
              No saved field values yet. Use &ldquo;Save to Profile&rdquo; on the Analyse tab to store answers for future forms.
            </div>
          ) : (
            savedMappings.map((row) => {
              const displayVal = Array.isArray(row.value)
                ? row.value.join(", ")
                : row.value;
              const isEditing = editingMappingId === row.id;
              return (
                <div
                  key={row.id}
                  className="border border-slate-200 rounded-md p-2.5 space-y-1.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-slate-800 capitalize break-words">
                        {row.normalizedLabel}
                      </div>
                      <span className="inline-block mt-0.5 px-1.5 py-0.5 rounded bg-slate-100 text-[10px] text-slate-600">
                        {row.hostname === "global.fillom" ? "Global" : row.hostname}
                      </span>
                    </div>
                    <div className="flex gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingMappingId(row.id);
                          setEditingMappingValue(displayVal);
                        }}
                        className="p-1 text-slate-400 hover:text-indigo-600"
                        title="Edit"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await learnedMappingsRepository.removeMapping(row.id);
                          await loadProfile();
                          flashStatus("Saved value deleted.");
                        }}
                        className="p-1 text-slate-400 hover:text-rose-600"
                        title="Delete"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {isEditing ? (
                    <form
                      onSubmit={async (e) => {
                        e.preventDefault();
                        const nextVal = Array.isArray(row.value)
                          ? editingMappingValue
                              .split(",")
                              .map((s) => s.trim())
                              .filter(Boolean)
                          : editingMappingValue.trim();
                        await learnedMappingsRepository.updateMappingValue(
                          row.id,
                          nextVal
                        );
                        setEditingMappingId(null);
                        await loadProfile();
                        flashStatus("Saved value updated.");
                      }}
                      className="flex gap-1.5"
                    >
                      <input
                        type="text"
                        value={editingMappingValue}
                        onChange={(e) => setEditingMappingValue(e.target.value)}
                        className="flex-1 rounded border border-slate-300 px-2 py-1 text-xs"
                      />
                      <button
                        type="submit"
                        className="px-2 py-1 text-xs bg-indigo-600 text-white rounded hover:bg-indigo-700"
                      >
                        Save
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingMappingId(null)}
                        className="px-2 py-1 text-xs text-slate-600 hover:bg-slate-200 rounded"
                      >
                        Cancel
                      </button>
                    </form>
                  ) : (
                    <div className="text-xs text-slate-600 break-words">
                      {displayVal}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
