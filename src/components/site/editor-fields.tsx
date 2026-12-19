import { Plus, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

export function TextField({
  id,
  label,
  value,
  onChange,
  multiline = false,
  placeholder,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  multiline?: boolean;
  placeholder?: string;
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      {multiline ? (
        <Textarea
          id={id}
          value={value}
          rows={3}
          {...(placeholder ? { placeholder } : {})}
          onChange={(event) => onChange(event.target.value)}
        />
      ) : (
        <Input
          id={id}
          value={value}
          {...(placeholder ? { placeholder } : {})}
          onChange={(event) => onChange(event.target.value)}
        />
      )}
    </div>
  );
}

export type FieldDef<T> = {
  key: keyof T & string;
  label: string;
  // "list" edits an array of short words as comma-separated text.
  kind?: "text" | "textarea" | "list";
  placeholder?: string;
};

// Edits a list of entries (projects, skills, links...) with add and remove buttons.
export function ItemList<T extends Record<string, string | string[]>>({
  id,
  itemName,
  items,
  fields,
  empty,
  onChange,
}: {
  id: string;
  itemName: string;
  items: T[];
  fields: FieldDef<T>[];
  empty: T;
  onChange: (items: T[]) => void;
}) {
  function update(index: number, key: string, value: string | string[]) {
    onChange(items.map((item, i) => (i === index ? ({ ...item, [key]: value } as T) : item)));
  }

  return (
    <div className="space-y-4">
      {items.map((item, index) => (
        <fieldset key={index} className="rounded-lg border border-border bg-background/40 p-4">
          <legend className="px-1 font-mono text-xs text-muted-foreground">
            {itemName} {index + 1}
          </legend>
          <div className="grid gap-4 sm:grid-cols-2">
            {fields.map((field) => {
              const raw = item[field.key];
              const isList = field.kind === "list";
              return (
                <div
                  key={field.key}
                  className={field.kind === "textarea" || isList ? "sm:col-span-2" : undefined}
                >
                  <TextField
                    id={`${id}-${index}-${field.key}`}
                    label={field.label}
                    multiline={field.kind === "textarea"}
                    value={Array.isArray(raw) ? raw.join(", ") : (raw ?? "")}
                    {...(field.placeholder ? { placeholder: field.placeholder } : {})}
                    onChange={(value) =>
                      update(
                        index,
                        field.key,
                        isList ? value.split(",").map((part) => part.trimStart()) : value,
                      )
                    }
                  />
                </div>
              );
            })}
          </div>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="mt-3 text-destructive hover:text-destructive"
            onClick={() => onChange(items.filter((_, i) => i !== index))}
          >
            <Trash2 aria-hidden="true" />
            Remove {itemName.toLowerCase()} {index + 1}
          </Button>
        </fieldset>
      ))}
      <Button type="button" variant="outline" size="sm" onClick={() => onChange([...items, empty])}>
        <Plus aria-hidden="true" />
        Add {itemName.toLowerCase()}
      </Button>
    </div>
  );
}
