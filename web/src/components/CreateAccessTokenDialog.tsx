import { CopyIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "react-hot-toast";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { userServiceClient } from "@/connect";
import useCurrentUser from "@/hooks/useCurrentUser";
import useLoading from "@/hooks/useLoading";
import { useTranslate } from "@/utils/i18n";

interface Props {
  onClose: () => void;
  onSuccess: () => void;
}

function CreatedToken({ token, onClose }: { token: string; onClose: () => void }) {
  const t = useTranslate();
  const field = useRef<HTMLTextAreaElement>(null);
  const [copyState, setCopyState] = useState<"idle" | "copying" | "copied" | "manual">("idle");

  useEffect(() => {
    field.current?.focus();
  }, []);

  const copyToken = async () => {
    setCopyState("copying");
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(token);
        setCopyState("copied");
        return;
      }
    } catch {
      // Some browsers deny clipboard access even on HTTPS.
    }

    // On HTTP, copy the selected text directly and leave it selected if copying fails.
    const textarea = field.current;
    if (!textarea) return;
    textarea.focus();
    textarea.select();
    try {
      setCopyState(document.execCommand("copy") ? "copied" : "manual");
    } catch {
      setCopyState("manual");
    }
  };

  return (
    <>
      <DialogHeader>
        <DialogTitle aria-live="polite">{t("setting.access-token-section.create-dialog.token-ready")}</DialogTitle>
        <DialogDescription>
          {t(
            token ? "setting.access-token-section.create-dialog.token-warning" : "setting.access-token-section.create-dialog.token-missing",
          )}
        </DialogDescription>
      </DialogHeader>
      {token && (
        <div className="grid min-w-0 gap-2">
          <Label htmlFor="created-access-token">{t("setting.access-token-section.token")}</Label>
          <textarea
            ref={field}
            id="created-access-token"
            className="w-full min-w-0 select-text resize-none rounded-md border bg-muted p-3 font-mono text-base break-all md:text-sm"
            dir="ltr"
            readOnly
            rows={3}
            spellCheck={false}
            autoComplete="off"
            value={token}
            onClick={(event) => event.currentTarget.select()}
          />
          <div role="status" className="text-sm text-muted-foreground empty:hidden">
            {copyState === "copied" && t("setting.access-token-section.access-token-copied-to-clipboard")}
            {copyState === "manual" && t("setting.access-token-section.create-dialog.copy-manually")}
          </div>
        </div>
      )}
      <DialogFooter>
        <Button className="min-h-11" variant="outline" onClick={onClose}>
          {t("common.close")}
        </Button>
        {token && (
          <Button className="min-h-11" disabled={copyState === "copying"} onClick={copyToken}>
            <CopyIcon aria-hidden="true" />
            {t("setting.access-token-section.create-dialog.copy-token")}
          </Button>
        )}
      </DialogFooter>
    </>
  );
}

function CreateAccessTokenDialog({ onClose, onSuccess }: Props) {
  const t = useTranslate();
  const currentUser = useCurrentUser();
  const [description, setDescription] = useState("");
  const [expiration, setExpiration] = useState(30);
  const [token, setToken] = useState<string | null>(null);
  const requestState = useLoading(false);

  // Expiration options in days (0 = never expires)
  const expirationOptions = [
    {
      label: t("setting.access-token-section.create-dialog.duration-1m"),
      value: 30,
    },
    {
      label: t("setting.access-token-section.create-dialog.duration-90d"),
      value: 90,
    },
    {
      label: t("setting.access-token-section.create-dialog.duration-never"),
      value: 0,
    },
  ];

  const handleSaveBtnClick = async () => {
    if (!description.trim()) {
      toast.error(t("message.description-is-required"));
      return;
    }

    try {
      requestState.setLoading();
      const response = await userServiceClient.createPersonalAccessToken({
        parent: currentUser?.name,
        description: description.trim(),
        expiresInDays: expiration,
      });

      setToken(response.token);
      requestState.setFinish();
    } catch {
      requestState.setError();
      toast.error(t("setting.access-token-section.create-dialog.creation-failed"));
      return;
    }
    onSuccess();
  };

  // Only an explicit close may discard the one-time token.
  const dismissible = !requestState.isLoading && token === null;
  return (
    <Dialog open onOpenChange={(open) => !open && dismissible && onClose()}>
      <DialogContent
        className="max-w-md"
        showCloseButton={dismissible}
        onEscapeKeyDown={(event) => !dismissible && event.preventDefault()}
        onPointerDownOutside={(event) => !dismissible && event.preventDefault()}
      >
        {token !== null ? (
          <CreatedToken token={token} onClose={onClose} />
        ) : (
          <>
            <DialogHeader>
              <DialogTitle>{t("setting.access-token-section.create-dialog.create-access-token")}</DialogTitle>
            </DialogHeader>
            <div className="flex flex-col gap-4">
              <div className="grid gap-2">
                <Label htmlFor="description">
                  {t("setting.access-token-section.create-dialog.description")} <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="description"
                  type="text"
                  placeholder={t("setting.access-token-section.create-dialog.some-description")}
                  value={description}
                  disabled={requestState.isLoading}
                  onChange={(event) => setDescription(event.target.value)}
                />
              </div>
              <div className="grid gap-2">
                <Label>
                  {t("setting.access-token-section.create-dialog.expiration")} <span className="text-destructive">*</span>
                </Label>
                <RadioGroup
                  value={expiration.toString()}
                  onValueChange={(value) => setExpiration(Number(value))}
                  className="flex flex-wrap gap-4"
                  disabled={requestState.isLoading}
                >
                  {expirationOptions.map((option) => (
                    <div key={option.value} className="flex items-center space-x-2">
                      <RadioGroupItem value={option.value.toString()} id={`expiration-${option.value}`} />
                      <Label htmlFor={`expiration-${option.value}`}>{option.label}</Label>
                    </div>
                  ))}
                </RadioGroup>
              </div>
            </div>
            <DialogFooter>
              <Button variant="ghost" disabled={requestState.isLoading} onClick={onClose}>
                {t("common.cancel")}
              </Button>
              <Button disabled={requestState.isLoading} onClick={handleSaveBtnClick}>
                {t("common.create")}
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

export default CreateAccessTokenDialog;
