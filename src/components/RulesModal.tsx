import React, { useState } from 'react';
import { X } from 'lucide-react';
import {
  DEFAULT_PRICE_CONFIG,
  ITEM_CATALOG,
  PriceConfig,
  ROLE_DESCRIPTIONS,
  ROLE_LABELS,
  TRAIT_DESCRIPTIONS,
  TRAIT_LABELS,
} from '../types/game';
import { getItemPrice } from '../engine/gameLogic';
import { RoleArtwork, TraitArtwork } from './PixelArtwork';

interface RulesModalProps {
  open: boolean;
  priceConfig?: PriceConfig;
  onClose: () => void;
}

export const RulesModal: React.FC<RulesModalProps> = ({ open, priceConfig, onClose }) => {
  const [tab, setTab] = useState<'roles' | 'items' | 'flow'>('roles');

  if (!open) return null;

  const infPrices = priceConfig?.informant ?? DEFAULT_PRICE_CONFIG.informant;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="人狼Quest ルール一覧"
    >
      <div className="w-full max-w-3xl max-h-[85vh] flex flex-col bg-[#2a201a] border-2 border-white/20 pixel-frame rounded-xl overflow-hidden text-slate-200">
        <div className="px-5 py-3.5 border-b border-white/10 flex items-center justify-between shrink-0">
          <h2 className="font-display text-lg font-bold text-amber-200">
            人狼Quest ルール・役職・アイテム
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300 hover:text-white cursor-pointer"
            aria-label="閉じる"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-5 pt-3 shrink-0">
          <div className="grid grid-cols-3 gap-1 p-1 bg-[#19130f] rounded-lg border border-white/10">
            <button
              type="button"
              onClick={() => setTab('roles')}
              className={`py-1.5 text-xs font-medium rounded cursor-pointer ${
                tab === 'roles' ? 'bg-amber-500 text-slate-950 font-semibold' : 'text-slate-300'
              }`}
            >
              役職と特性
            </button>
            <button
              type="button"
              onClick={() => setTab('items')}
              className={`py-1.5 text-xs font-medium rounded cursor-pointer ${
                tab === 'items' ? 'bg-amber-500 text-slate-950 font-semibold' : 'text-slate-300'
              }`}
            >
              夜店・情報屋・仕事
            </button>
            <button
              type="button"
              onClick={() => setTab('flow')}
              className={`py-1.5 text-xs font-medium rounded cursor-pointer ${
                tab === 'flow' ? 'bg-amber-500 text-slate-950 font-semibold' : 'text-slate-300'
              }`}
            >
              流れ・勝利条件
            </button>
          </div>
        </div>

        <div className="p-5 overflow-y-auto space-y-4 text-xs">
          {tab === 'roles' && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {(['adventurer', 'werewolf', 'accomplice', 'vampire'] as const).map((role) => (
                  <div
                    key={role}
                    className="p-3 rounded-lg bg-[#19130f] border border-white/10 flex items-start gap-3"
                  >
                    <RoleArtwork role={role} sizeClass="w-14 h-14" />
                    <div className="min-w-0 space-y-1">
                      <div className="font-display font-semibold text-amber-200 text-sm">
                        {ROLE_LABELS[role]}
                      </div>
                      <p className="text-slate-300 leading-relaxed">{ROLE_DESCRIPTIONS[role]}</p>
                    </div>
                  </div>
                ))}
              </div>

              <div className="space-y-2 pt-2 border-t border-white/10">
                <div className="font-semibold text-slate-200">
                  冒険者ランダム特性（設定画面で採用と出現確率を変更可能）
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {(
                    [
                      'normal',
                      'demon_possessed',
                      'good_person',
                      'fallen_dark',
                      'addict',
                      'elder',
                    ] as const
                  ).map((trait) => (
                    <div
                      key={trait}
                      className="p-2.5 rounded-lg bg-[#19130f] border border-white/10 flex items-start gap-2.5"
                    >
                      <TraitArtwork trait={trait} sizeClass="w-12 h-12" />
                      <div className="min-w-0">
                        <div className="font-display font-semibold text-sky-300">
                          {TRAIT_LABELS[trait]}
                          {trait === 'elder' && (
                            <span className="font-sans text-[11px] text-slate-400 font-normal ml-1.5">
                              （3日目昼に中毒者から変化）
                            </span>
                          )}
                        </div>
                        <p className="text-slate-400 mt-0.5 leading-relaxed">
                          {TRAIT_DESCRIPTIONS[trait]}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}

          {tab === 'items' && (
            <>
              <div className="space-y-2">
                <div className="font-semibold text-slate-200">夜店のアイテム</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {Object.values(ITEM_CATALOG).map((item) => (
                    <div key={item.id} className="p-3 rounded-lg bg-[#19130f] border border-white/10 space-y-1">
                      <div className="flex justify-between font-semibold text-white">
                        <span>{item.name}</span>
                        <span className="font-mono-num text-amber-300">
                          {getItemPrice(item.id, priceConfig)}ドル
                        </span>
                      </div>
                      <p className="text-slate-300">{item.detail}</p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-white/10">
                <div className="space-y-1.5">
                  <div className="font-semibold text-slate-200">情報屋</div>
                  <div className="p-2.5 rounded-lg bg-[#19130f] border border-white/10 space-y-1 text-slate-300">
                    <div>
                      <strong className="text-white">
                        情報収集 ({infPrices.investigate}ドル):
                      </strong>{' '}
                      生存者1人の役職を見る。翌ターン（次が昼なら次の夜）判明。
                    </div>
                    <div>
                      <strong className="text-white">
                        共犯者の目 ({infPrices.accomplice_eye}ドル・共犯者専用):
                      </strong>{' '}
                      人狼を1人知る（2人以上いる場合はランダムで1人判明）。
                    </div>
                    <div>
                      <strong className="text-white">
                        墓荒らし ({infPrices.grave_rob}ドル):
                      </strong>{' '}
                      死亡者1人の役職を見る。翌ターン（次が昼なら次の夜）判明。
                    </div>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="font-semibold text-slate-200">仕事（3枚から1枚選択）</div>
                  <div className="p-2.5 rounded-lg bg-[#19130f] border border-white/10 space-y-1.5 text-slate-300">
                    <div className="flex justify-between">
                      <span className="text-slate-200">全役職共通</span>
                      <span className="font-mono-num text-amber-300">1ドル / 2ドル / 3ドル</span>
                    </div>
                    <p className="text-[11px] text-slate-400">
                      ※冒険者特性「中毒者」はすべて3ドル、「老人」は仕事不可となります。
                    </p>
                  </div>
                </div>
              </div>
            </>
          )}

          {tab === 'flow' && (
            <div className="space-y-2.5 text-slate-300 leading-relaxed">
              <div className="p-3 rounded-lg bg-[#19130f] border border-white/10 space-y-1">
                <div className="font-semibold text-white">同時行動・ターン構成・煙玉</div>
                <p>・全員が行動を選択（またはパス）して「選択終了」を押すと、行動がランダムな順番で同時に実行されます。</p>
                <p>・昼のターン（1ターン）：会議の発言、アイテムの使用、他者へのアイテム譲渡ができます。制限時間がなくなると夜へ移行します。</p>
                <p>・夜のターン（3ターン）：アイテム購入、アイテム使用、情報屋、仕事から選んで行動します。</p>
                <p>・煙玉は全体に影響し、2ターンの間すべての手斧・光の弓矢の命中率が10%になります。</p>
              </div>
              <div className="p-3 rounded-lg bg-[#19130f] border border-white/10 space-y-1">
                <div className="font-semibold text-white">勝利条件</div>
                <p>・冒険者サイド：すべての人狼を討伐すれば勝利。</p>
                <p>・人狼サイド：すべての冒険者を倒せば勝利（共犯者も勝利）。</p>
                <p>・吸血鬼：上記いずれかの決着時に生存していれば単独勝利。</p>
                <p>・道化師（てるてる）（冒険者特性）：自分が死亡した瞬間に即単独勝利。</p>
              </div>
              <div className="p-3 rounded-lg bg-[#19130f] border border-white/10 space-y-1">
                <div className="font-semibold text-white">ボイスチャット（オンライン部屋）</div>
                <p>・生存者の昼：生存者同士で会話でき、その声は死亡者にも届きます。</p>
                <p>・夜間・死亡時：夜間は自動で音声ミュートになり、死亡時も自動でミュートに切り替わります。</p>
                <p>・死亡者専用（霊界通話）：死亡者だけは生存者・死亡者全員の声が聞こえ、会話は死亡者同士のみで行えます。</p>
              </div>
              <div className="p-3 rounded-lg bg-[#19130f] border border-white/10 space-y-1">
                <div className="font-semibold text-white">オンライン部屋と再入室</div>
                <p>・3桁の数字パスワードを設定して番号付きの部屋を作成できます。</p>
                <p>・対戦中に一度退室しても、同じ「部屋番号・プレイヤー名・3桁パスワード」で途中から再入室できます。</p>
              </div>
            </div>
          )}
        </div>

        <div className="px-5 py-3 border-t border-white/10 flex justify-end shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-semibold rounded-lg cursor-pointer"
          >
            閉じる
          </button>
        </div>
      </div>
    </div>
  );
};
