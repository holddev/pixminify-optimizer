import {
  faviconManifest,
  updateFaviconManifest,
} from "../../../../lib/stores/faviconStore";
import { Input } from "../../../ui/Input";

export function ManifestSettingsControls() {
  const cfg = faviconManifest.value;

  return (
    <div class="space-y-3.5">
      <Input
        label="Nombre de la Aplicación"
        value={cfg.name}
        onInput={(e) =>
          updateFaviconManifest({ name: (e.target as HTMLInputElement).value })
        }
        placeholder="ej. Mi Proyecto Web"
        sizeVariant="sm"
      />

      <Input
        label="Nombre Corto (Icono Móvil)"
        value={cfg.shortName}
        onInput={(e) =>
          updateFaviconManifest({ shortName: (e.target as HTMLInputElement).value })
        }
        placeholder="ej. Proyecto"
        sizeVariant="sm"
      />

      <div class="grid grid-cols-2 gap-2">
        <div class="space-y-1">
          <label class="text-[10px] font-mono text-editorial/80 block">
            Color de Tema
          </label>
          <div class="flex items-center gap-1.5 bg-card/40 p-1 rounded-lg border border-white/10">
            <input
              type="color"
              value={cfg.themeColor}
              onInput={(e) =>
                updateFaviconManifest({
                  themeColor: (e.target as HTMLInputElement).value,
                })
              }
              class="size-6 rounded-sm border-0 cursor-pointer p-0 bg-transparent"
            />
            <span class="text-[10px] font-mono text-editorial/90 truncate">
              {cfg.themeColor}
            </span>
          </div>
        </div>

        <div class="space-y-1">
          <label class="text-[10px] font-mono text-editorial/80 block">
            Color Fondo PWA
          </label>
          <div class="flex items-center gap-1.5 bg-card/40 p-1 rounded-lg border border-white/10">
            <input
              type="color"
              value={cfg.backgroundColor}
              onInput={(e) =>
                updateFaviconManifest({
                  backgroundColor: (e.target as HTMLInputElement).value,
                })
              }
              class="size-6 rounded-sm border-0 cursor-pointer p-0 bg-transparent"
            />
            <span class="text-[10px] font-mono text-editorial/90 truncate">
              {cfg.backgroundColor}
            </span>
          </div>
        </div>
      </div>

      <Input
        label="URL de Inicio (Start URL)"
        value={cfg.startUrl}
        onInput={(e) =>
          updateFaviconManifest({ startUrl: (e.target as HTMLInputElement).value })
        }
        placeholder="/"
        sizeVariant="sm"
      />
    </div>
  );
}
