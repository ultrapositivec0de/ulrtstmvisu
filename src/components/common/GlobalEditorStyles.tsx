import React from 'react';

interface GlobalEditorStylesProps {
  visualStyle: 'standard' | 'neon';
  neonTextColored: boolean;
}

export const GlobalEditorStyles: React.FC<GlobalEditorStylesProps> = React.memo(({
  visualStyle,
  neonTextColored,
}) => {
  return (
    <style dangerouslySetInnerHTML={{ __html: `
      :root {
        --accent: var(--accent-hex);
        --accent-rgb: var(--accent-color);
      }
      ${visualStyle === 'neon' ? `
        .theme-neon h1, .theme-neon h2, .theme-neon h3 {
          text-shadow: 0 0 15px rgb(var(--accent-color) / 0.6), 0 0 5px rgb(var(--accent-color) / 0.4);
        }
        .theme-neon .markdown-body h1, .theme-neon .markdown-body h2, .theme-neon .markdown-body h3 {
          border-bottom: 1px solid rgb(var(--accent-color) / 0.3);
        }
        .theme-neon button.bg-cyan-600, .theme-neon button.bg-cyan-500 {
          box-shadow: 0 0 20px rgb(var(--accent-color) / 0.5), 0 0 10px rgb(var(--accent-color) / 0.3);
          text-shadow: none;
        }
        .theme-neon .logo-s {
          text-shadow: 1px 1px 0 rgba(0,0,0,0.8), -1px -1px 0 rgba(0,0,0,0.8), 2px 2px 6px rgba(0,0,0,0.6);
          color: var(--text-main);
          font-weight: 1000;
          -webkit-text-stroke: 0.3px rgba(0,0,0,0.4);
          display: flex;
          align-items: center;
          justify-content: center;
        }
        .theme-neon .neon-tab-glow {
          box-shadow: 0 0 15px rgb(var(--accent-color) / 0.4), 0 0 5px rgb(var(--accent-color) / 0.2);
          border: 1px solid rgb(var(--accent-color) / 0.5);
        }
        ${neonTextColored ? `
          .wysiwyg-editor, .wysiwyg-editor *, #main-editor {
            color: var(--accent);
            caret-color: var(--accent);
          }
          .wysiwyg-editor strong, .wysiwyg-editor b, #main-editor strong, #main-editor b {
            font-weight: 700;
          }
        ` : ''}
      ` : ''}
      .bg-cyan-600, .bg-cyan-500 { background-color: var(--accent); }
      .hover\\:bg-cyan-600:hover, .hover\\:bg-cyan-500:hover { background-color: var(--accent); filter: brightness(0.9); }
      .text-cyan-400, .text-cyan-500 { color: var(--accent); }
      .border-cyan-500, .border-cyan-400 { border-color: var(--accent); }
      .from-cyan-500 { --tw-gradient-from: var(--accent); }
      .to-blue-600 { --tw-gradient-to: var(--accent); filter: brightness(1.1); }
      .shadow-cyan-500\\/20 { --tw-shadow-color: var(--accent); }
      .shadow-cyan-900\\/20 { --tw-shadow-color: var(--accent); opacity: 0.2; }
      .bg-cyan-500\\/10 { background-color: rgb(var(--accent-color) / 0.1); }
      .border-cyan-500\\/50 { border-color: rgb(var(--accent-color) / 0.5); }
      .hover\\:bg-cyan-500\\/10:hover { background-color: rgb(var(--accent-color) / 0.1); }
      @keyframes swing {
        0%, 100% { transform: rotate(0deg); }
        20% { transform: rotate(15deg); }
        40% { transform: rotate(-10deg); }
        60% { transform: rotate(5deg); }
        80% { transform: rotate(-5deg); }
      }
      .animate-swing {
        animation: swing 2s ease-in-out infinite;
        transform-origin: top center;
      }

      .toolbar-btn {
        width: var(--toolbar-btn-size, 3rem);
        height: var(--toolbar-btn-size, 3rem);
        font-size: var(--toolbar-btn-font-size, 1rem);
      }
      .toolbar-btn svg {
        width: var(--toolbar-icon-size, 1.25rem);
        height: var(--toolbar-icon-size, 1.25rem);
      }
      
      .wysiwyg-editor p,
      .wysiwyg-editor ul,
      .wysiwyg-editor ol,
      .wysiwyg-editor h1,
      .wysiwyg-editor h2,
      .wysiwyg-editor h3,
      .wysiwyg-editor h4,
      .wysiwyg-editor h5,
      .wysiwyg-editor h6,
      .wysiwyg-editor,
      #main-editor,
      .markdown-body {
        scroll-padding-bottom: 7rem;
      }
      .wysiwyg-editor blockquote,
      .wysiwyg-editor pre {
        margin-top: var(--wysiwyg-spacing, 18px);
        margin-bottom: var(--wysiwyg-spacing, 18px);
      }
      .wysiwyg-editor table,
      .wysiwyg-editor img {
        margin-top: var(--wysiwyg-spacing, 18px);
        margin-bottom: var(--wysiwyg-spacing, 18px);
      }

      .custom-scrollbar::-webkit-scrollbar {
        width: 6px;
      }
      .custom-scrollbar::-webkit-scrollbar-track {
        background: transparent;
      }
      .custom-scrollbar::-webkit-scrollbar-thumb {
        background: var(--scrollbar-thumb, #334155);
        border-radius: 10px;
      }
      .custom-scrollbar::-webkit-scrollbar-thumb:hover {
        background: var(--scrollbar-thumb-hover, #475569);
      }
      
      .prose img {
        border-radius: 0.75rem;
        margin: 1.5rem 0;
      }
      .wysiwyg-editor table {
        border-collapse: collapse;
        width: 100%;
        margin: 1.5rem 0;
        border: 1px dashed var(--border-color);
      }
      .wysiwyg-editor table th, .wysiwyg-editor table td {
        border: 1px solid var(--border-color);
        padding: 10px 12px;
        min-width: 90px;
        height: 42px;
        position: relative;
      }
      .wysiwyg-editor th {
        background-color: var(--bg-card);
        font-weight: 700;
        text-align: left;
        color: var(--accent);
      }
      /* Empty cells helper */
      .wysiwyg-editor th:empty::before, .wysiwyg-editor td:empty::before {
        content: "✎...";
        color: rgb(var(--accent-color) / 0.55);
        font-size: 0.75rem;
        position: absolute;
        left: 12px;
        top: 50%;
        transform: translateY(-50%);
        pointer-events: none;
        font-style: italic;
      }
      .wysiwyg-editor table th:focus, .wysiwyg-editor table td:focus {
        outline: 2px solid var(--accent);
        outline-offset: -2px;
        background-color: rgb(var(--accent-color) / 0.08);
      }
      .pull-left {
        float: left;
        margin-right: 1.5rem;
        margin-bottom: 1rem;
        max-width: 45%;
      }
      .pull-right {
        float: right;
        margin-left: 1.5rem;
        margin-bottom: 1rem;
        max-width: 45%;
      }
      .text-center {
        text-align: center;
      }
      .text-justify {
        text-align: justify;
      }
      .clearfix::after {
        content: "";
        clear: both;
        display: table;
      }
      .no-scrollbar::-webkit-scrollbar {
        display: none;
      }
      .no-scrollbar {
        -ms-overflow-style: none;
        scrollbar-width: none;
      }
    `}} />
  );
});

GlobalEditorStyles.displayName = 'GlobalEditorStyles';
