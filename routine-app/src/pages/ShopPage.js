import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import './ShopPage.css';

/**
 * ShopPage - 포인트 상점
 */
function ShopPage() {
  const navigate = useNavigate();
  const [items, setItems] = useState([]);
  const [myItems, setMyItems] = useState([]);
  const [userPoints, setUserPoints] = useState(0);
  const [activeTab, setActiveTab] = useState('shop'); // 'shop' or 'my-items'

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) {
      alert('로그인이 필요합니다.');
      navigate('/login');
      return;
    }

    fetchShopData();
  }, [navigate]);

  const fetchShopData = async () => {
    try {
      const token = localStorage.getItem('token');

      // 포인트 조회
      const pointsRes = await fetch('http://localhost:3000/api/points', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const pointsData = await pointsRes.json();
      setUserPoints(pointsData.data?.total_points || 0);

      // 상점 아이템 조회
      const itemsRes = await fetch('http://localhost:3000/api/shop/items', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const itemsData = await itemsRes.json();
      setItems(itemsData.data || []);

      // 내 아이템 조회
      const myItemsRes = await fetch('http://localhost:3000/api/shop/my-items', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const myItemsData = await myItemsRes.json();
      setMyItems(myItemsData.data || []);

    } catch (error) {
      console.error('상점 데이터 로딩 오류:', error);
    }
  };

  const handlePurchase = async (itemId, itemName, price) => {
    if (userPoints < price) {
      alert(`포인트가 부족합니다!\n필요: ${price}P\n보유: ${userPoints}P`);
      return;
    }

    if (!window.confirm(`${itemName}을(를) ${price}P에 구매하시겠습니까?`)) {
      return;
    }

    try {
      const token = localStorage.getItem('token');
      const response = await fetch('http://localhost:3000/api/shop/purchase', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ itemId })
      });

      const data = await response.json();

      if (data.success) {
        alert(data.message);
        fetchShopData(); // 데이터 새로고침
      } else {
        alert(data.message || '구매에 실패했습니다.');
      }
    } catch (error) {
      console.error('구매 오류:', error);
      alert('구매 중 오류가 발생했습니다.');
    }
  };

  const handleEquip = async (purchaseId) => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch('http://localhost:3000/api/shop/equip', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ purchaseId })
      });

      const data = await response.json();

      if (data.success) {
        alert(data.message);
        fetchShopData(); // 데이터 새로고침
      } else {
        alert(data.message || '장착에 실패했습니다.');
      }
    } catch (error) {
      console.error('장착 오류:', error);
      alert('장착 중 오류가 발생했습니다.');
    }
  };

  const groupedItems = items.reduce((acc, item) => {
    if (!acc[item.item_type]) {
      acc[item.item_type] = [];
    }
    acc[item.item_type].push(item);
    return acc;
  }, {});

  return (
    <div className="shop-container">
      <button className="back-button" onClick={() => navigate('/main')}>
        ← 메인으로
      </button>

      <header className="shop-header">
        <h1>🛒 포인트 상점</h1>
        <div className="points-display">
          💰 보유 포인트: <span className="points-value">{userPoints}P</span>
        </div>
      </header>

      <div className="tab-buttons">
        <button 
          className={`tab-button ${activeTab === 'shop' ? 'active' : ''}`}
          onClick={() => setActiveTab('shop')}
        >
          상점
        </button>
        <button 
          className={`tab-button ${activeTab === 'my-items' ? 'active' : ''}`}
          onClick={() => setActiveTab('my-items')}
        >
          내 아이템
        </button>
      </div>

      {activeTab === 'shop' ? (
        <div className="shop-content">
          {Object.keys(groupedItems).map(itemType => (
            <div key={itemType} className="item-category">
              <h2 className="category-title">
                {itemType === 'banner' ? '🎨 배너' : itemType === 'badge' ? '🏆 배지' : '🎁 기타'}
              </h2>
              <div className="items-grid">
                {groupedItems[itemType].map(item => (
                  <div key={item.id} className="shop-item">
                    <div className="item-icon">{item.name.split(' ')[0]}</div>
                    <h3 className="item-name">{item.name}</h3>
                    <p className="item-description">{item.description}</p>
                    <div className="item-footer">
                      <span className="item-price">{item.price}P</span>
                      <button 
                        className="buy-button"
                        onClick={() => handlePurchase(item.id, item.name, item.price)}
                        disabled={myItems.some(mi => mi.item_id === item.id)}
                      >
                        {myItems.some(mi => mi.item_id === item.id) ? '보유중' : '구매'}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="my-items-content">
          {myItems.length === 0 ? (
            <div className="empty-state">
              <p>아직 구매한 아이템이 없습니다.</p>
              <button onClick={() => setActiveTab('shop')}>상점 가기</button>
            </div>
          ) : (
            <div className="my-items-grid">
              {myItems.map(item => (
                <div key={item.id} className={`my-item ${item.is_equipped ? 'equipped' : ''}`}>
                  <div className="item-icon">{item.name.split(' ')[0]}</div>
                  <h3 className="item-name">{item.name}</h3>
                  <p className="item-description">{item.description}</p>
                  <button 
                    className={`equip-button ${item.is_equipped ? 'equipped' : ''}`}
                    onClick={() => handleEquip(item.id)}
                  >
                    {item.is_equipped ? '✓ 장착중' : '장착하기'}
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default ShopPage;
