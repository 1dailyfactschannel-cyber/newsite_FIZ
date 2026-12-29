"use client";
import { Select } from "@base-ui/react/select";
import { Check, ChevronDown } from "lucide-react";

export type SelectOption = string | { id: string; name: string };
type Common = {
  label: string;
  options: readonly SelectOption[];
  placeholder?: string;
  disabled?: boolean;
};
type Props = Common &
  (
    | { multiple: true; value: string[]; onChange: (value: string[]) => void }
    | { multiple?: false; allowEmpty?: boolean; value: string; onChange: (value: string) => void }
  );

export function CompactSelect(props: Props) {
  const { label, options, placeholder = "Не выбрано", disabled } = props;
  const items = options.map((option) =>
    typeof option === "string" ? { value: option, label: option } : { value: option.id, label: option.name },
  );
  const selected = props.multiple ? props.value : props.value ? [props.value] : [];
  const labels = selected.map((value) => items.find((item) => item.value === value)?.label ?? value);
  // Preserve selections from older records even if a directory item was deactivated.
  for (const value of selected) {
    if (!items.some((item) => item.value === value)) items.push({ value, label: value });
  }
  if (!props.multiple && props.allowEmpty !== false && !items.some((item) => item.value === "")) {
    items.unshift({ value: "", label: placeholder });
  }
  const content = (
    <>
      <Select.Trigger className="compact-select-trigger" aria-label={label} title={labels.join(", ") || placeholder}>
        <Select.Value className="compact-select-value">
          {labels.length ? (
            props.multiple ? (
              <>
                <span className="compact-select-chip">{labels[0]}</span>
                {labels.length > 1 && <span className="compact-select-count">+{labels.length - 1}</span>}
              </>
            ) : (
              labels[0]
            )
          ) : (
            <span className="compact-select-placeholder">{placeholder}</span>
          )}
        </Select.Value>
        <Select.Icon className="compact-select-chevron">
          <ChevronDown size={15} />
        </Select.Icon>
      </Select.Trigger>
      <Select.Portal>
        <Select.Positioner
          className="compact-select-positioner"
          sideOffset={5}
          align="start"
          alignItemWithTrigger={false}
        >
          <Select.Popup className="compact-select-popup">
            <Select.List className="compact-select-list">
              {items.map((item) => (
                <Select.Item
                  key={item.value}
                  value={item.value}
                  label={item.label}
                  className={"compact-select-item" + (props.multiple ? " is-multi" : "")}
                >
                  {props.multiple && (
                    <span className="compact-select-check">
                      <Select.ItemIndicator>
                        <Check size={12} />
                      </Select.ItemIndicator>
                    </span>
                  )}
                  <Select.ItemText className="compact-select-item-label">{item.label}</Select.ItemText>
                  {!props.multiple && (
                    <Select.ItemIndicator className="compact-select-indicator">
                      <Check size={15} />
                    </Select.ItemIndicator>
                  )}
                </Select.Item>
              ))}
              {!items.length && <div className="compact-select-empty">Нет вариантов</div>}
            </Select.List>
          </Select.Popup>
        </Select.Positioner>
      </Select.Portal>
    </>
  );
  return props.multiple ? (
    <Select.Root<string, true>
      multiple
      value={props.value}
      onValueChange={props.onChange}
      items={items}
      disabled={disabled}
      modal={false}
    >
      {content}
    </Select.Root>
  ) : (
    <Select.Root<string>
      value={props.value}
      onValueChange={(value) => props.onChange(value ?? "")}
      items={items}
      disabled={disabled}
      modal={false}
    >
      {content}
    </Select.Root>
  );
}
