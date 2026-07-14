import React, { useState, useEffect, useRef } from 'react';
import type { Tag, TagTreeNode } from '../../shared/types';

interface TagSelectorProps {
  selectedTagIds: number[];
  onChange: (tagIds: number[]) => void;
  disabled?: boolean;
}

const PRESET_COLORS = [
  '#3b82f6', '#ef4444', '#10b981', '#f59e0b',
  '#8b5cf6', '#ec4899', '#06b6d4', '#f97316',
  '#6366f1', '#14b8a6', '#e11d48', '#84cc16',
];

const TagSelector: React.FC<TagSelectorProps> = ({ selectedTagIds, onChange, disabled }) => {
  const [tagTree, setTagTree] = useState<TagTreeNode[]>([]);
  const [allTags, setAllTags] = useState<Tag[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [showDropdown, setShowDropdown] = useState(false);
  const [showCreateInput, setShowCreateInput] = useState(false);
  const [newTagName, setNewTagName] = useState('');
  const [newTagColor, setNewTagColor] = useState(PRESET_COLORS[0]);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    loadTags();
  }, []);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setShowDropdown(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const loadTags = async () => {
    const tree = await window.electronAPI?.tags.getTree();
    const all = await window.electronAPI?.tags.getAll();
    setTagTree(tree || []);
    setAllTags(all || []);
  };

  const selectedTags = allTags.filter(t => selectedTagIds.includes(t.id));

  const filteredTags = allTags.filter(t =>
    t.name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const handleToggleTag = (tagId: number) => {
    if (disabled) return;
    if (selectedTagIds.includes(tagId)) {
      onChange(selectedTagIds.filter(id => id !== tagId));
    } else {
      onChange([...selectedTagIds, tagId]);
    }
  };

  const isPathInput = newTagName.includes('/');

  const handleQuickCreate = async () => {
    const name = newTagName.trim();
    if (!name) return;

    try {
      let created: any;

      if (name.includes('/')) {
        // Path-based creation
        const segments = name.split('/').map(s => s.trim()).filter(s => s.length > 0);
        if (segments.length === 0) return;
        created = await window.electronAPI.tags.createByPath({
          segments,
          color: newTagColor,
        });
      } else {
        // Single tag creation
        created = await window.electronAPI.tags.create({
          name,
          color: newTagColor,
        });
      }

      if (created && created.id) {
        onChange([...selectedTagIds, created.id]);
        setNewTagName('');
        setShowCreateInput(false);
        setShowDropdown(false);
        loadTags();
      } else {
        alert('创建标签失败，请重试');
      }
    } catch (err) {
      console.error('Tag creation failed:', err);
      alert('创建标签失败：' + (err instanceof Error ? err.message : '未知错误'));
    }
  };

  const findParentChain = (tagId: number): Tag[] => {
    const chain: Tag[] = [];
    let current = allTags.find(t => t.id === tagId);
    while (current) {
      chain.unshift(current);
      current = current.parent_id ? allTags.find(t => t.id === current!.parent_id) : undefined;
    }
    return chain;
  };

  return (
    <div className="tag-selector" ref={dropdownRef}>
      {/* Selected tags */}
      <div className="tag-selector-chips" onClick={() => !disabled && setShowDropdown(true)}>
        {selectedTags.length === 0 ? (
          <span className="text-secondary text-sm">点击选择标签...</span>
        ) : (
          selectedTags.map(tag => (
            <span
              key={tag.id}
              className="tag-chip"
              style={{ backgroundColor: tag.color }}
            >
              {tag.name}
              {!disabled && (
                <span
                  style={{ cursor: 'pointer', marginLeft: 2 }}
                  onClick={(e) => { e.stopPropagation(); handleToggleTag(tag.id); }}
                >
                  ×
                </span>
              )}
            </span>
          ))
        )}
      </div>

      {/* Dropdown */}
      {showDropdown && !disabled && (
        <div className="tag-dropdown">
          <div className="tag-dropdown-search">
            <input
              type="text"
              className="form-input"
              placeholder="搜索或输入新标签..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              autoFocus
              onKeyDown={(e) => {
                if (e.key === 'Enter' && searchTerm.trim()) {
                  const match = filteredTags.find(t => t.name === searchTerm.trim());
                  if (!match) {
                    setNewTagName(searchTerm.trim());
                    setShowCreateInput(true);
                    setSearchTerm('');
                  }
                }
              }}
            />
          </div>

          {/* Tag list */}
          <div className="tag-dropdown-list">
            {filteredTags.map(tag => {
              const chain = findParentChain(tag.id);
              const pathLabel = chain.map(t => t.name).join(' › ');
              const isSelected = selectedTagIds.includes(tag.id);
              return (
                <div
                  key={tag.id}
                  className={`tag-dropdown-item ${isSelected ? 'selected' : ''}`}
                  onClick={() => handleToggleTag(tag.id)}
                >
                  <span className="tag-color-dot" style={{ backgroundColor: tag.color }} />
                  <span className="tag-name">{pathLabel}</span>
                  {isSelected && <span className="tag-check">✓</span>}
                </div>
              );
            })}

            {searchTerm && filteredTags.length === 0 && (
              <div
                className="tag-dropdown-item tag-create-hint"
                onClick={() => {
                  setNewTagName(searchTerm.trim());
                  setShowCreateInput(true);
                  setSearchTerm('');
                }}
              >
                + 创建标签 "{searchTerm}"
              </div>
            )}
          </div>

          {/* Quick create */}
          {showCreateInput && (
            <div className="tag-create-bar">
              {/* Path tree preview */}
              {isPathInput && (
                <div className="path-preview mb-2">
                  <div className="text-sm text-secondary mb-1">将创建以下标签层级：</div>
                  {newTagName.trim().split('/').map(s => s.trim()).filter(s => s.length > 0).map((segment, i, arr) => (
                    <div key={i} className="path-preview-item" style={{ paddingLeft: i * 16 }}>
                      {i === arr.length - 1 ? '└─ 🆕 ' : '├─ '}
                      {segment}
                    </div>
                  ))}
                </div>
              )}
              <div className="flex gap-2 items-center">
                {PRESET_COLORS.map(c => (
                  <div
                    key={c}
                    className="color-swatch"
                    style={{
                      backgroundColor: c,
                      border: newTagColor === c ? '2px solid var(--color-text)' : '2px solid transparent',
                    }}
                    onClick={() => setNewTagColor(c)}
                  />
                ))}
              </div>
              <div className="flex gap-2 mt-2">
                <input
                  type="text"
                  className="form-input"
                  placeholder={isPathInput ? "父标签/子标签" : "标签名称"}
                  value={newTagName}
                  onChange={(e) => setNewTagName(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleQuickCreate()}
                  autoFocus
                />
                <button className="btn btn-primary btn-sm" onClick={handleQuickCreate}>
                  创建
                </button>
                <button className="btn btn-sm" onClick={() => setShowCreateInput(false)}>
                  取消
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default TagSelector;
