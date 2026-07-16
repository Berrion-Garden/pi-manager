# ExtensionsHelper (`app/helpers/extensions_helper.rb`)

## Purpose

View helper module that generates Tailwind CSS class strings for extension type badges. Used in `index.html.erb`, `show.html.erb`, and `_extension_card.html.erb`.

## Methods

### `extension_type_badge_class(type, size: :sm)`

Returns a complete Tailwind class string for a badge indicating the extension type.

| Parameter | Values | Default |
|-----------|--------|---------|
| `type` | Any string | — |
| `size` | `:sm` (default) or `:lg` | `:sm` |

**Styling rules:**

- `"npm"` type → blue badge (`bg-blue-900/40 text-blue-300 border-blue-800/50`)
- Any other type → amber badge (`bg-amber-900/40 text-amber-300 border-amber-800/50`)
- `:sm` size → `px-2 py-0.5 rounded text-xs`
- `:lg` size → `px-3 py-1 rounded-lg text-sm`

All sizes include base: `inline-flex items-center font-medium border`

## Usage Examples

```erb
# In _extension_card.html.erb (sm badge):
<span class="<%= extension_type_badge_class(ext[:type]) %>">
  <%= ext[:type] %>
</span>

# In show.html.erb (lg badge):
<span class="<%= extension_type_badge_class(@extension[:type], size: :lg) %>">
  <%= @extension[:type] %>
</span>
```

## Testing

4 unit tests in `test/helpers/extensions_helper_test.rb` cover all size/type combinations:
- npm + sm → blue, rounded, text-xs
- npm + lg → blue, rounded-lg, text-sm
- non-npm + sm → amber, rounded, text-xs
- non-npm + lg → amber, rounded-lg, text-sm