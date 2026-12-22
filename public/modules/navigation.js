// public/modules/navigation.js
import { apiPost } from './utils.js?v=3.0.3';
let isAllTasksView = false;
let pendingSetlistId = null;
export function goToScreen(screenName) {
    var _a, _b;
    $('.screen').removeClass('active');
    $('#screen-' + screenName).addClass('active');
    // Нижняя навигация
    $('.nav-item').removeClass('active');
    $('.nav-item[data-target="' + ({ setlists: 'songs', ideas: 'content' }[screenName] || screenName) + '"]').addClass('active');
    // FAB
    const hideFab = ['home', 'setlists', 'concerts', 'calendar'].includes(screenName);
    $('body').toggleClass('on-setlists', hideFab);
    $('#fab-add').toggle(!hideFab);
    window.scrollTo(0, 0);
    if (screenName === "calendar")
        (_a = window.loadCalendar3) === null || _a === void 0 ? void 0 : _a.call(window);
    if (screenName === "home")
        (_b = window.loadHome) === null || _b === void 0 ? void 0 : _b.call(window);
    // Загрузка данных
    if (screenName === 'setlists') {
        loadSongs();
        loadSetlistsTemplates();
    }
    if (screenName === 'concerts')
        loadConcerts();
    if (screenName === 'content') {
        if (isAllTasksView)
            loadAllPendingTasks();
        else
            renderCalendar();
    }
    if (screenName === 'songs')
        loadSongs();
    if (screenName === 'ideas')
        loadIdeas();
}
export function initNavigation() {
    // Клик по карточкам на главной
    $('.home-card').on('click', function () { goToScreen($(this).data('target')); });
    // Клик по нижней навигации
    $('.bottom-nav').on('click', '.nav-item', function (e) {
        e.preventDefault();
        goToScreen($(this).data('target'));
    });
    $(document).on("click", "[data-screen3]", function () { goToScreen(this.dataset.screen3); });
    // FAB
    $('#fab-add').on('click', function () {
        const active = $('.screen.active').attr('id').replace('screen-', '');
        if (active === 'content') {
            const now = new Date();
            const date = $('#day-content-area').data('date') || `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
            if (!date) {
                alert('Сначала выберите день в календаре!');
                return;
            }
            openContentModal(null, date);
        }
        else if (active === 'setlists') {
            openTemplateModal(null);
        }
        else if (active === 'ideas') {
            openIdeaModal(null);
        }
        else {
            $('#zonePickerModal').css('display', 'flex');
        }
    });
    $('#add-setlist-btn').on('click', () => openTemplateModal(null));
    $('#add-concert-btn').on('click', () => openConcertModal(null));
    $('.zone-pick-btn').on('click', function () {
        $('#zonePickerModal').hide();
        openAddSongModal($(this).data('zone'));
    });
    // Экспорт для других модулей
    window.goToScreen = goToScreen;
    window.isAllTasksView = () => isAllTasksView;
    window.toggleAllTasksView = () => { isAllTasksView = !isAllTasksView; };
    window.pendingSetlistId = () => pendingSetlistId;
    window.setPendingSetlistId = (id) => { pendingSetlistId = id; };
}
