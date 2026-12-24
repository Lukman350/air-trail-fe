import { useState } from 'react';
import { Check, Share2 } from 'lucide-react';
import { copyLink } from '@/shared/lib/copyLink';
import { t } from '@/shared/lib/i18n';
import { Button } from '@/shared/ui/button';

/** Shares a link to the selected aircraft: with the phone's share menu, or else by copying it. */
export default function ShareButton({ name }: { name: string }) {
  const [copied, setCopied] = useState(false);

  const share = async () => {
    // The address bar is a link to the selected aircraft
    const url = window.location.href;

    // On a computer copying is quicker than its share menu
    if (matchMedia('(pointer: coarse)').matches && 'share' in navigator) {
      // Rejects when the visitor closes the menu
      await navigator.share({ title: t('{name} on Air Trail', { name }), text: t('Follow {name} live on Air Trail', { name }), url }).catch(() => {});
      return;
    }

    if (await copyLink(url)) {
      setCopied(true);
      setTimeout(setCopied, 2000, false);
    }
  };

  return (
    <Button variant="outline" size="sm" className="cursor-pointer" onClick={share}>
      {copied ? <Check /> : <Share2 />} <span role="status">{copied ? t('Link copied') : t('Share')}</span>
    </Button>
  );
}
