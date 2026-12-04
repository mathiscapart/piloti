"use client";

import { useRouter } from "next/navigation";
import { useActionState, useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  EVENT_TYPES,
  EVENT_TYPE_LABEL,
  UNITS,
  UNIT_LABEL,
  type EventType,
  type Unit,
} from "@/lib/enums";
import { formKey } from "@/lib/form-values";
import type { ActionResult } from "@/lib/types";

const emptyState: ActionResult = { error: null };

export interface EventFormValues {
  name: string;
  type: string;
  startDate: string; // "YYYY-MM-DDTHH:mm"
  endDate: string;
  unit: string; // "" = tout le groupe
  location: string;
  description: string;
  campPlaceId: string; // "" = aucun lieu de camp rattaché
  registrationOpen: boolean;
  registrationDeadline: string; // "" = pas de limite
}

export function EventForm({
  action,
  defaults,
  submitLabel,
  places = [],
  units = UNITS,
  allowAlreadyHappened = false,
}: {
  action: (prev: ActionResult, formData: FormData) => Promise<ActionResult>;
  defaults?: Partial<EventFormValues>;
  submitLabel: string;
  places?: { id: string; name: string }[];
  // Branches proposées au choix — restreintes au périmètre du chef (D-024) par
  // la page appelante, qui seule dispose de la session. « Tout le groupe »
  // reste toujours ouvert : un événement de groupe concerne tout le monde.
  units?: readonly string[];
  // #75 — création seulement : case « Cet événement a déjà eu lieu ».
  allowAlreadyHappened?: boolean;
}) {
  const router = useRouter();
  const [state, formAction, pending] = useActionState<ActionResult, FormData>(
    action,
    emptyState,
  );
  const [alreadyHappened, setAlreadyHappened] = useState(false);
  const alreadyHappenedRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    // Succès = redirection serveur ; ici on n'affiche un toast que sur erreur.
    if (state.error) toast.error(state.error);
    // React réinitialise le formulaire après l'action, y compris cette case
    // pourtant contrôlée : on la remet d'accord avec l'état.
    if (alreadyHappenedRef.current) {
      alreadyHappenedRef.current.checked = alreadyHappened;
    }
  }, [state, alreadyHappened]);

  // #108 — après un refus, le serveur renvoie la saisie : elle prime sur les
  // valeurs initiales (une case non cochée est absente du FormData).
  const v = state.values;
  const d: Partial<EventFormValues> | undefined = v
    ? { ...v, registrationOpen: v.registrationOpen === "on" }
    : defaults;

  return (
    <form key={formKey(v)} action={formAction} className="space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor="name">Titre</Label>
        <Input
          id="name"
          name="name"
          required
          maxLength={120}
          defaultValue={d?.name ?? ""}
          placeholder="Réunion de rentrée, week-end de groupe…"
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="type">Type</Label>
          <select
            id="type"
            name="type"
            defaultValue={d?.type ?? "REUNION"}
            className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm text-earth"
          >
            {EVENT_TYPES.map((t) => (
              <option key={t} value={t}>
                {EVENT_TYPE_LABEL[t as EventType]}
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="unit">Branche concernée</Label>
          <select
            id="unit"
            name="unit"
            defaultValue={d?.unit ?? ""}
            className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm text-earth"
          >
            <option value="">Tout le groupe</option>
            {units.map((u) => (
              <option key={u} value={u}>
                {UNIT_LABEL[u as Unit]}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="min-w-0 space-y-1.5">
          <Label htmlFor="startDate">Début</Label>
          <Input
            id="startDate"
            name="startDate"
            type="datetime-local"
            required
            defaultValue={d?.startDate ?? ""}
            className="min-w-0 max-w-full appearance-none"
          />
        </div>
        <div className="min-w-0 space-y-1.5">
          <Label htmlFor="endDate">Fin</Label>
          <Input
            id="endDate"
            name="endDate"
            type="datetime-local"
            required
            defaultValue={d?.endDate ?? ""}
            className="min-w-0 max-w-full appearance-none"
          />
        </div>
      </div>

      {allowAlreadyHappened ? (
        <label className="flex items-start gap-2">
          <input
            ref={alreadyHappenedRef}
            type="checkbox"
            name="alreadyHappened"
            checked={alreadyHappened}
            onChange={(e) => setAlreadyHappened(e.target.checked)}
            className="mt-0.5 size-4 accent-forest"
          />
          <span className="text-sm font-medium text-earth">
            Cet événement a déjà eu lieu
            <span className="block text-xs font-normal text-trail">
              Pour l&apos;enregistrer après coup (présences, historique) : ni
              inscriptions ni annonce aux membres.
            </span>
          </span>
        </label>
      ) : null}

      <div className="space-y-1.5">
        <Label htmlFor="location">Lieu</Label>
        <Input
          id="location"
          name="location"
          maxLength={200}
          defaultValue={d?.location ?? ""}
          placeholder="Local scout, gare de…"
        />
      </div>

      {places.length > 0 ? (
        <div className="space-y-1.5">
          <Label htmlFor="campPlaceId">Lieu de camp (base)</Label>
          <select
            id="campPlaceId"
            name="campPlaceId"
            defaultValue={d?.campPlaceId ?? ""}
            className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm text-earth"
          >
            <option value="">Aucun</option>
            {places.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
          <p className="text-xs text-trail">
            Rattache l&apos;événement à un lieu de la base pour l&apos;historique
            et l&apos;avis de fin de camp.
          </p>
        </div>
      ) : null}

      <div className="space-y-1.5">
        <Label htmlFor="description">Description</Label>
        <Textarea
          id="description"
          name="description"
          rows={3}
          maxLength={2000}
          defaultValue={d?.description ?? ""}
          placeholder="Infos pratiques, matériel à apporter, horaires détaillés…"
        />
      </div>

      {/* US-P04 — inscriptions (sans objet pour un événement déjà passé) */}
      <div
        className="space-y-3 rounded-xl bg-sand/50 p-4"
        hidden={alreadyHappened}
      >
        <label className="flex items-start gap-2">
          <input
            type="checkbox"
            name="registrationOpen"
            defaultChecked={d?.registrationOpen ?? false}
            className="mt-0.5 size-4 accent-forest"
          />
          <span className="text-sm font-medium text-earth">
            Ouvrir les inscriptions
            <span className="block text-xs font-normal text-trail">
              Les membres pourront répondre présent / absent / peut-être.
            </span>
          </span>
        </label>
        <div className="min-w-0 space-y-1.5">
          <Label htmlFor="registrationDeadline">
            Date limite d&apos;inscription (facultatif)
          </Label>
          <Input
            id="registrationDeadline"
            name="registrationDeadline"
            type="datetime-local"
            defaultValue={d?.registrationDeadline ?? ""}
            className="min-w-0 max-w-full appearance-none"
          />
        </div>
      </div>

      {state.error ? (
        <p className="rounded-md border border-brick/30 bg-brick-soft px-3 py-2 text-sm font-medium text-brick-ink">
          {state.error}
        </p>
      ) : null}

      <div className="flex gap-2">
        <Button type="submit" disabled={pending}>
          {pending ? "Enregistrement…" : submitLabel}
        </Button>
        <Button
          type="button"
          variant="outline"
          onClick={() => router.back()}
          disabled={pending}
        >
          Annuler
        </Button>
      </div>
    </form>
  );
}
