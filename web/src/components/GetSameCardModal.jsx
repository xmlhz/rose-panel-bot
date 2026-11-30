import React, { useEffect } from 'react';
import { Clock, Copy, ExternalLink, IdCard, Server, ShieldCheck, X } from 'lucide-react';
import { useI18n } from '../lib/i18n.jsx';
import { copyText, haptic, openExternalUrl } from '../lib/telegram.js';
import { DEPLOY_GUIDE_URL, DEPLOY_GUIDE_URL_EN } from './WhatsNewModal.jsx';

export default function GetSameCardModal({ onClose, onToast }) {
  const { isEn, L } = useI18n();
  const guideUrl = isEn ? DEPLOY_GUIDE_URL_EN : DEPLOY_GUIDE_URL;

  const highlights = [
    {
      icon: IdCard,
      text: L('玫瑰瓷风格的个人名片和分享海报', 'Porcelain-styled personal card & shareable QR poster'),
    },
    {
      icon: ShieldCheck,
      text: L('带五层防骚扰的私信助手', 'Bidirectional PM assistant with 5-layer anti-spam shield'),
    },
    {
      icon: Server,
      text: L('支持 Komari、哪吒等探针的节点面板', 'Server monitor supporting Komari, Nezha, NodeGet & JSON'),
    },
  ];

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const handleOpenGuide = () => {
    haptic('medium');
    openExternalUrl(guideUrl);
  };

  const handleCopyGuide = async () => {
    const ok = await copyText(guideUrl);
    onToast?.(
      ok
        ? L('已复制，可以在电脑上打开', 'Copied — you can open it on your computer')
        : L('复制失败', 'Copy failed')
    );
  };

  return (
    <div className="whatsnew-backdrop" onClick={onClose}>
      <div
        className="whatsnew-modal"
        role="dialog"
        aria-modal="true"
        aria-label={L('做一张属于你的名片', 'Create your own card')}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="whatsnew-head get-same-head">
          <div className="whatsnew-title">
            <span>🌹 {L('做一张属于你的名片', 'Create Your Own Card')}</span>
          </div>
          <button
            type="button"
            className="icon-btn"
            aria-label={L('关闭', 'Close')}
            onClick={onClose}
          >
            <X size={16} />
          </button>
        </div>

        <div className="whatsnew-body get-same-body">
          <p className="get-same-intro">
            {L(
              '在 Telegram 里拥有自己的个人名片、私信助手和节点探针，免费部署在 Cloudflare 上。',
              'Host your own personal card, anti-spam PM bot, and server probe inside Telegram on Cloudflare free tier.'
            )}
          </p>

          <div className="get-same-highlights">
            {highlights.map(({ icon: Icon, text }) => (
              <div className="get-same-highlight-row" key={text}>
                <span className="get-same-icon">
                  <Icon size={15} />
                </span>
                <span>{text}</span>
              </div>
            ))}
          </div>

          <div className="get-same-box">
            <div className="get-same-box-title">{L('需要准备', 'What you need')}</div>
            <div className="get-same-box-text">
              {L(
                '一个 Telegram 账号、一个免费的 Cloudflare 账号、一个 GitHub 账号。',
                'A Telegram account, a free Cloudflare account, and a GitHub account.'
              )}
            </div>
            <div className="get-same-box-bold">
              {L('不需要 TG 会员、不需要服务器，也不用写代码', 'No TG Premium, no VPS, no coding needed')}
            </div>
          </div>

          <div className="get-same-eta">
            <Clock size={14} color="var(--accent)" style={{ flexShrink: 0 }} />
            <span>
              {L(
                '大概需要：约 10～20 分钟，建议在电脑上操作。',
                'Estimated time: ~10–20 min (best done on desktop).'
              )}
            </span>
          </div>
        </div>

        <div className="whatsnew-foot get-same-foot">
          <button
            type="button"
            className="btn btn-soft btn-sm"
            onClick={handleCopyGuide}
          >
            <Copy size={13} /> {L('复制教程链接', 'Copy Guide Link')}
          </button>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={handleOpenGuide}
          >
            {L('查看部署教程', 'Deploy Guide')} <ExternalLink size={13} />
          </button>
        </div>
      </div>
    </div>
  );
}
