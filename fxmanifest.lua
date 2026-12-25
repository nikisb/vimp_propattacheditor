fx_version 'cerulean'
game 'common'
lua54 'yes'

name 'dev_propattacheditor'
description 'Balkan Vice Roleplay — standalone Prop Attachment Editor (bone prop attachment, full prop catalog, animations, scenarios, camera, export)'
version '1.1.0'

shared_script 'config.lua'
shared_script 'locales.lua'
shared_script 'prop_catalog.lua'
shared_script 'scenarios_data.lua'
shared_script 'anim_catalog.lua'
client_script 'client.lua'
server_script 'server.lua'

ui_page 'html/index.html'
files {
	'html/index.html',
	'html/style.css',
	'html/app.js',
	'html/fonts/*.ttf',
	'html/fonts/*.txt',
	'data/props.tsv',
	'data/anim_*.tsv',
}
