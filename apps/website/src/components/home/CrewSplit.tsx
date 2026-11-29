'use client';

import Image from 'next/image';
import { useState } from 'react';
import { Glyph, type GlyphKey } from '@tekom/ui';
import type { Crew } from '@/content/home';
import { CrewScene } from './CrewScene';
import styles from './crews.module.css';

type Props = { crew: Crew; flip: boolean; tenures: string[] };

export function CrewSplit({ crew, flip, tenures }: Props) {
    const [active, setActive] = useState<string | null>(null);
    const tools = crew.roles.map((role) => role.tool as GlyphKey);
    const photo = crew.groupPhoto;

    return (
        <div className={flip ? `${styles.split} ${styles.flip}` : styles.split} data-crew={crew.key}>
            <figure className={styles.group}>
                {photo ? (
                    <Image src={photo.src} alt={photo.alt} width={photo.width} height={photo.height} sizes="(max-width: 900px) 100vw, 700px" />
                ) : (
                    <div className={styles.lineup}>
                        <CrewScene kind={crew.scene} tools={tools} active={active} />
                    </div>
                )}
                <figcaption>
                    <b className="display">{crew.title}</b>
                    <span>{crew.body}</span>
                </figcaption>
            </figure>
            <ul className={styles.roles}>
                {crew.roles.map((role, i) => (
                    <li
                        key={role.tool}
                        tabIndex={0}
                        data-tool={role.tool}
                        onMouseEnter={() => setActive(role.tool)}
                        onMouseLeave={() => setActive(null)}
                        onFocus={() => setActive(role.tool)}
                        onBlur={() => setActive(null)}
                    >
                        <Glyph name={role.tool as GlyphKey} />
                        <div>
                            <b>{role.role}</b>
                            <span className="mono">{tenures[i]}*</span>
                        </div>
                    </li>
                ))}
            </ul>
        </div>
    );
}
