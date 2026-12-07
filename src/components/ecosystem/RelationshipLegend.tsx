import { relationshipTypes, type EcosystemEntry, type RelationshipType } from "@/lib/content/schema";

/**
 * Explains how ecosystem entries relate to Synapse, so no relationship is implied
 * beyond what has been confirmed.
 */
export function RelationshipLegend({ entries }: { entries: EcosystemEntry[] }) {
  const types = (Object.keys(relationshipTypes) as RelationshipType[]).filter((t) => t !== "unconfirmed");
  const unconfirmed = entries.filter((e) => e.relationship.type === "unconfirmed");
  return (
    <div className="border-t border-line pt-8">
      <p className="label text-mute">How the ecosystem is classified</p>
      <dl className="mt-6 grid gap-x-8 gap-y-6 sm:grid-cols-2 lg:grid-cols-4">
        {types.map((type) => {
          const members = entries.filter((e) => e.relationship.type === type);
          return (
            <div key={type}>
              <dt className="font-medium tracking-[-0.015em]">{relationshipTypes[type].label}</dt>
              <dd className="mt-1.5 text-[0.9375rem] leading-snug text-mute">
                {relationshipTypes[type].description}
                {members.length ? <span className="mt-2 block text-fg">{members.map((m) => m.name).join(", ")}</span> : null}
              </dd>
            </div>
          );
        })}
      </dl>
      {unconfirmed.length ? (
        <p className="mt-8 max-w-[60ch] text-[0.9375rem] text-mute">
          Entries shown as &ldquo;{relationshipTypes.unconfirmed.label}&rdquo; ({unconfirmed.map((e) => e.name).join(", ")}) are part of
          the Synapse ecosystem; the precise nature of each relationship is being confirmed and no ownership is implied.
        </p>
      ) : null}
    </div>
  );
}
