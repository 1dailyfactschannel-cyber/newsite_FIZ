import { Plus } from "lucide-react";

/** Existing create action, presented as a compact, accessible toolbar icon. */
export function CreateAction({
  label,
  onClick,
  disabled = false,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      className="btn primary crm-create-action"
      title={label}
      aria-label={label}
      onClick={onClick}
      disabled={disabled}
    >
      <Plus size={19} aria-hidden="true" />
    </button>
  );
}
