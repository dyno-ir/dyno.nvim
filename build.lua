local root = vim.fn.fnamemodify(debug.getinfo(1, 'S').source:sub(2), ':p:h')
dofile(root .. '/lua/dyno/init.lua').build()
